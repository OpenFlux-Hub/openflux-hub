import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createZmkFrameParser,
  encodeZmkFrame,
} from '../../src/modules/zmk-keyboard/protocol/ZmkFraming.js';
import {
  ZMK_LOCK_STATE,
  ZMK_META_ERROR,
  ZMK_SAVE_CHANGES_ERROR,
  ZMK_SET_BINDING_RESULT,
  ZMK_SET_LAYER_PROPS_RESULT,
  decodeSint32,
  decodeStudioRequest,
  decodeStudioResponse,
  encodeSint32,
  encodeStudioBehaviorsRequest,
  encodeStudioKeymapRequest,
  encodeStudioResponseForTest,
} from '../../src/modules/zmk-keyboard/protocol/ZmkProtobuf.js';
import {
  ZMK_HID_USAGE_PAGE,
  createMockZmkWorkspaceData,
  decodeZmkHidUsage,
  encodeZmkHidUsage,
  formatZmkBinding,
  formatZmkHidUsage,
  inferBehaviorParamSlots,
  parseZmkHidUsageHex,
} from '../../src/modules/zmk-keyboard/protocol/ZmkKeycodes.js';
import { ZmkProtocol } from '../../src/modules/zmk-keyboard/protocol/ZmkProtocol.js';
import zmkKeyboardModule from '../../src/modules/zmk-keyboard/index.js';
import {
  HARDWARE_CONTROL_MATRIX,
  verifyExtension,
} from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockSerialPort(onWrite) {
  let controllerRef = null;
  let closed = false;
  const readable = new ReadableStream({
    start(controller) {
      controllerRef = controller;
    },
  });
  const writable = new WritableStream({
    async write(chunk) {
      if (typeof onWrite === 'function') {
        await onWrite(chunk, {
          push(bytes) {
            if (!closed && controllerRef) controllerRef.enqueue(bytes);
          },
        });
      }
    },
  });

  return {
    readable,
    writable,
    opened: false,
    async open() {
      this.opened = true;
    },
    async close() {
      closed = true;
      this.opened = false;
      try {
        controllerRef?.close();
      } catch {
        // ignore double close
      }
    },
    pushIncoming(bytes) {
      if (!closed && controllerRef) controllerRef.enqueue(bytes);
    },
    getInfo() {
      return { usbVendorId: 0x1d50, usbProductId: 0x615e };
    },
  };
}

test('ZigZag sint32 codec round-trips positive, negative, and boundary values accurately', () => {
  const samples = [0, 1, -1, 2, -2, 150, -1500, 2400, -2400, 32767, -32768];
  for (const val of samples) {
    assert.equal(decodeSint32(encodeSint32(val)), val, `sint32 round-trip failed for ${val}`);
  }
});

test('ZmkProtobuf encodes and decodes behaviors, keymap, physical layouts, save errors, and notifications', () => {
  // Behaviors list (packed & unpacked)
  const listReq = encodeStudioBehaviorsRequest({ requestId: 10, command: 'list_all_behaviors' });
  assert.deepEqual(decodeStudioRequest(listReq), {
    requestId: 10,
    subsystem: 'behaviors',
    command: 'list_all_behaviors',
  });

  const packedResp = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 10, listAllBehaviors: [1, 2, 3, 9, 42] })
  );
  assert.equal(packedResp.subsystem, 'behaviors');
  assert.equal(packedResp.command, 'list_all_behaviors');
  assert.deepEqual(packedResp.behaviors, [1, 2, 3, 9, 42]);

  const unpackedResp = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 11, listAllBehaviors: [4, 5, 6], unpacked: true })
  );
  assert.deepEqual(unpackedResp.behaviors, [4, 5, 6]);

  // Behavior details with all parameter descriptor kinds
  const detailReq = encodeStudioBehaviorsRequest({
    requestId: 12,
    command: 'get_behavior_details',
    behaviorId: 7,
  });
  assert.equal(decodeStudioRequest(detailReq).behaviorId, 7);

  const detailSpec = {
    id: 7,
    displayName: 'Combo Test',
    metadata: [
      {
        param1: [
          { name: 'Key', hidUsage: { keyboardMax: 0xe7, consumerMax: 0x02ff } },
          { name: 'Layer', layerId: {} },
          { name: 'Mode', constant: 3 },
        ],
        param2: [
          { name: 'Delay', range: { min: 10, max: 250 } },
          { name: 'Empty', nil: {} },
        ],
      },
    ],
  };
  const decodedDetail = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 12, behaviorDetails: detailSpec })
  );
  assert.equal(decodedDetail.subsystem, 'behaviors');
  assert.equal(decodedDetail.behaviorDetails.id, 7);
  assert.equal(decodedDetail.behaviorDetails.displayName, 'Combo Test');
  assert.deepEqual(decodedDetail.behaviorDetails.metadata[0].param1[0].hidUsage, {
    keyboardMax: 0xe7,
    consumerMax: 0x02ff,
  });
  assert.deepEqual(decodedDetail.behaviorDetails.metadata[0].param1[1].layerId, {});
  assert.equal(decodedDetail.behaviorDetails.metadata[0].param1[2].constant, 3);
  assert.deepEqual(decodedDetail.behaviorDetails.metadata[0].param2[0].range, { min: 10, max: 250 });
  assert.deepEqual(decodedDetail.behaviorDetails.metadata[0].param2[1].nil, {});

  // Keymap get_keymap round-trip including negative behaviorId (sint32)
  const mockData = createMockZmkWorkspaceData();
  mockData.keymap.layers[0].bindings[0] = { behaviorId: -3, param1: 0x00070004, param2: 99 };
  const kmDecoded = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 13, keymap: mockData.keymap })
  );
  assert.equal(kmDecoded.subsystem, 'keymap');
  assert.equal(kmDecoded.command, 'get_keymap');
  assert.equal(kmDecoded.keymap.layers.length, 3);
  assert.equal(kmDecoded.keymap.availableLayers, 6);
  assert.equal(kmDecoded.keymap.layers[0].bindings[0].behaviorId, -3);
  assert.equal(kmDecoded.keymap.layers[0].bindings[0].param1, 0x00070004);
  assert.equal(kmDecoded.keymap.layers[0].bindings[0].param2, 99);

  // Set layer binding request/response round-trip
  const setReq = encodeStudioKeymapRequest({
    requestId: 14,
    command: 'set_layer_binding',
    layerId: 1,
    keyPosition: 5,
    binding: { behaviorId: -2, param1: 0x0007001b, param2: 1 },
  });
  assert.deepEqual(decodeStudioRequest(setReq), {
    requestId: 14,
    subsystem: 'keymap',
    command: 'set_layer_binding',
    layerId: 1,
    keyPosition: 5,
    binding: { behaviorId: -2, param1: 0x0007001b, param2: 1 },
  });

  const setOk = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 14, setLayerBinding: ZMK_SET_BINDING_RESULT.OK })
  );
  assert.equal(setOk.ok, true);
  const setErr = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 14, setLayerBinding: ZMK_SET_BINDING_RESULT.INVALID_PARAMETERS })
  );
  assert.equal(setErr.ok, false);
  assert.equal(setErr.resultCode, ZMK_SET_BINDING_RESULT.INVALID_PARAMETERS);

  // Save changes ok & NO_SPACE
  const saveOk = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 15, saveChanges: true })
  );
  assert.equal(saveOk.ok, true);
  const saveNoSpace = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 16, saveChanges: { err: ZMK_SAVE_CHANGES_ERROR.NO_SPACE } })
  );
  assert.equal(saveNoSpace.ok, false);
  assert.equal(saveNoSpace.errorCode, ZMK_SAVE_CHANGES_ERROR.NO_SPACE);

  // Physical layout round-trip with negative rotation r (explicit corne42 split preset)
  const splitData = createMockZmkWorkspaceData('corne42');
  const plDecoded = decodeStudioResponse(
    encodeStudioResponseForTest({ requestId: 17, physicalLayouts: splitData.physicalLayouts })
  );
  assert.equal(plDecoded.physicalLayouts.layouts[0].name, 'Corne 42-Key Split');
  assert.equal(plDecoded.physicalLayouts.layouts[0].keys.length, 42);
  assert.equal(plDecoded.physicalLayouts.layouts[0].keys[39].r, -2400);

  // set_layer_props & check/discard
  const propsReq = encodeStudioKeymapRequest({
    requestId: 18,
    command: 'set_layer_props',
    layerId: 2,
    name: 'NUM',
  });
  assert.deepEqual(decodeStudioRequest(propsReq), {
    requestId: 18,
    subsystem: 'keymap',
    command: 'set_layer_props',
    layerId: 2,
    name: 'NUM',
  });
  assert.equal(
    decodeStudioResponse(
      encodeStudioResponseForTest({ requestId: 18, setLayerProps: ZMK_SET_LAYER_PROPS_RESULT.OK })
    ).ok,
    true
  );
  assert.equal(
    decodeStudioResponse(
      encodeStudioResponseForTest({ requestId: 19, checkUnsavedChanges: true })
    ).hasUnsavedChanges,
    true
  );
  assert.equal(
    decodeStudioResponse(
      encodeStudioResponseForTest({ requestId: 20, discardChanges: true })
    ).discarded,
    true
  );

  // Notification: unsaved_changes_status_changed
  const unsavedNotif = decodeStudioResponse(
    encodeStudioResponseForTest({
      kind: 'notification',
      event: 'unsaved_changes_status_changed',
      hasUnsavedChanges: true,
    })
  );
  assert.equal(unsavedNotif.kind, 'notification');
  assert.equal(unsavedNotif.subsystem, 'keymap');
  assert.equal(unsavedNotif.event, 'unsaved_changes_status_changed');
  assert.equal(unsavedNotif.hasUnsavedChanges, true);
});

test('ZmkKeycodes handles HID usage coding, behavior formatting, and mock 42-key workspace', () => {
  const usageA = encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x04);
  assert.equal(usageA, 0x00070004);
  assert.deepEqual(decodeZmkHidUsage(usageA), { page: 0x07, id: 0x04, raw: 0x00070004 });
  assert.equal(formatZmkHidUsage(usageA), 'A');
  assert.equal(parseZmkHidUsageHex('0x07:0x04'), usageA);
  assert.equal(parseZmkHidUsageHex('0x00070004'), usageA);

  const mock = createMockZmkWorkspaceData();
  assert.equal(mock.behaviors.length, 9);
  assert.equal(mock.keymap.layers.length, 3);
  for (const layer of mock.keymap.layers) {
    assert.equal(layer.bindings.length, 68);
  }
  assert.equal(mock.physicalLayouts.layouts[0].keys.length, 68);

  const splitMock = createMockZmkWorkspaceData('corne42');
  assert.equal(splitMock.physicalLayouts.layouts[0].keys.length, 42);

  assert.equal(
    inferBehaviorParamSlots(mock.behaviorsMap.get(3)).param1.kind,
    'layer_id'
  );
  assert.equal(
    inferBehaviorParamSlots(mock.behaviorsMap.get(3)).param2.kind,
    'hid_usage'
  );
  assert.equal(
    formatZmkBinding({ behaviorId: 1, param1: usageA, param2: 0 }, mock.behaviorsMap, mock.keymap.layers).primary,
    'A'
  );
  assert.equal(
    formatZmkBinding({ behaviorId: 2, param1: 1, param2: 0 }, mock.behaviorsMap, mock.keymap.layers).primary,
    'MO(1)'
  );
  assert.equal(
    formatZmkBinding({ behaviorId: 9, param1: 0, param2: 0 }, mock.behaviorsMap, mock.keymap.layers).primary,
    'UNLOCK'
  );
});

test('ZmkProtocol executes full ZMK-B RPC lifecycle with lock guard and unsaved notifications', async () => {
  const state = createMockZmkWorkspaceData();
  let savedBackup = JSON.stringify(state.keymap);
  let unlocked = false;
  let hasUnsaved = false;

  const port = createMockSerialPort((framedBytes, sink) => {
    const parser = createZmkFrameParser((payload) => {
      const req = decodeStudioRequest(payload);
      let respPayload;
      if (req.subsystem === 'core' && req.command === 'get_device_info') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          deviceInfo: { name: 'Corne Wireless', serialNumber: 'PRIVATE-SN' },
        });
      } else if (req.subsystem === 'core' && req.command === 'get_lock_state') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          lockState: unlocked ? ZMK_LOCK_STATE.UNLOCKED : ZMK_LOCK_STATE.LOCKED,
        });
      } else if (req.subsystem === 'behaviors' && req.command === 'list_all_behaviors') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          listAllBehaviors: state.behaviors.map((b) => b.id),
        });
      } else if (req.subsystem === 'behaviors' && req.command === 'get_behavior_details') {
        const detail = state.behaviors.find((b) => b.id === req.behaviorId);
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          behaviorDetails: detail,
        });
      } else if (req.subsystem === 'keymap' && req.command === 'get_keymap') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          keymap: state.keymap,
        });
      } else if (req.subsystem === 'keymap' && req.command === 'get_physical_layouts') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          physicalLayouts: state.physicalLayouts,
        });
      } else if (req.subsystem === 'keymap' && req.command === 'check_unsaved_changes') {
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          checkUnsavedChanges: hasUnsaved,
        });
      } else if (req.subsystem === 'keymap' && req.command === 'set_layer_binding') {
        if (!unlocked) {
          respPayload = encodeStudioResponseForTest({
            requestId: req.requestId,
            metaError: ZMK_META_ERROR.MSG_NOT_ALLOWED_WHILE_LOCKED,
          });
        } else {
          const layer = state.keymap.layers.find((l) => l.id === req.layerId);
          if (layer && layer.bindings[req.keyPosition]) {
            layer.bindings[req.keyPosition] = req.binding;
            hasUnsaved = true;
            respPayload = encodeStudioResponseForTest({
              requestId: req.requestId,
              setLayerBinding: ZMK_SET_BINDING_RESULT.OK,
            });
            sink.push(encodeZmkFrame(respPayload));
            sink.push(
              encodeZmkFrame(
                encodeStudioResponseForTest({
                  kind: 'notification',
                  event: 'unsaved_changes_status_changed',
                  hasUnsavedChanges: true,
                })
              )
            );
            return;
          }
          respPayload = encodeStudioResponseForTest({
            requestId: req.requestId,
            setLayerBinding: ZMK_SET_BINDING_RESULT.INVALID_LOCATION,
          });
        }
      } else if (req.subsystem === 'keymap' && req.command === 'save_changes') {
        if (!unlocked) {
          respPayload = encodeStudioResponseForTest({
            requestId: req.requestId,
            metaError: ZMK_META_ERROR.MSG_NOT_ALLOWED_WHILE_LOCKED,
          });
        } else {
          savedBackup = JSON.stringify(state.keymap);
          hasUnsaved = false;
          respPayload = encodeStudioResponseForTest({
            requestId: req.requestId,
            saveChanges: true,
          });
        }
      } else if (req.subsystem === 'keymap' && req.command === 'discard_changes') {
        state.keymap = JSON.parse(savedBackup);
        hasUnsaved = false;
        respPayload = encodeStudioResponseForTest({
          requestId: req.requestId,
          discardChanges: true,
        });
      }
      if (respPayload) sink.push(encodeZmkFrame(respPayload));
    });
    parser.feed(framedBytes);
  });

  const proto = new ZmkProtocol(port, { timeoutMs: 300 });
  const notifs = [];
  proto.onNotification((evt) => notifs.push(evt));

  const snap = await proto.loadStudioSnapshot();
  assert.equal(snap.keymap.layers.length, 3);
  assert.equal(snap.behaviors.length, 9);
  assert.equal(snap.physicalLayouts.layouts[0].keys.length, 68);
  assert.equal(snap.hasUnsavedChanges, false);

  // Locked device rejects write
  await assert.rejects(
    () =>
      proto.setLayerBinding({
        layerId: 0,
        keyPosition: 1,
        behaviorId: 1,
        param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x04),
      }),
    /锁定/
  );

  // Unlock and write
  unlocked = true;
  await proto.setLayerBinding({
    layerId: 0,
    keyPosition: 1,
    behaviorId: 1,
    param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x04),
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(notifs.some((n) => n.event === 'unsaved_changes_status_changed' && n.hasUnsavedChanges === true));
  assert.equal(await proto.checkUnsavedChanges(), true);

  // Discard restores original binding (1 = 0x1e on standard 65% ANSI row 0 col 1)
  assert.equal(await proto.discardChanges(), true);
  const restored = await proto.getKeymap();
  assert.equal(restored.layers[0].bindings[1].param1, encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1e));

  // Write again and save persistently
  await proto.setLayerBinding({
    layerId: 0,
    keyPosition: 1,
    behaviorId: 1,
    param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x05),
  });
  const saved = await proto.saveChanges();
  assert.equal(saved.ok, true);
  assert.equal(await proto.checkUnsavedChanges(), false);

  await proto.dispose();
});

test('zmk-keyboard v0.2.0 passes all 6 verify-ext gates with zero WebHID collisions and honest battery invariants', async () => {
  assert.match(zmkKeyboardModule.manifest.version, /^0\.(?:[2-9]|\d{2,})\.\d+$/);
  for (const hw of HARDWARE_CONTROL_MATRIX) {
    assert.equal(zmkKeyboardModule.match(hw.rawDevice).matched, false);
  }
  assert.equal(zmkKeyboardModule.mockDevices[0].hasBattery, false);
  assert.equal(zmkKeyboardModule.mockDevices[0].batteryPercent, null);

  const extDir = path.join(SOURCE_ROOT, 'src/modules/zmk-keyboard');
  assert.equal(fs.existsSync(path.join(extDir, 'protocol/ZmkKeycodes.js')), true);

  const report = await verifyExtension(extDir);
  assert.equal(
    report.pass,
    true,
    `zmk-keyboard v0.2.0 failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
