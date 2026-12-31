/**
 * @astraflux/ui-kit (SDK v1 Semantic UI Layer)
 *
 * Re-exports existing base UI primitives untouched and provides the unified
 * DriverWorkspaceShell plus lightweight pure-controlled semantic components.
 */

import { createPortal } from 'react-dom';

export {
  Button,
  Card,
  Panel,
  Input,
  Switch,
  Slider,
  Badge,
  Modal,
  Tabs,
  SidebarItem,
  Select,
} from '../components/ui/index.js';

export {
  DriverWorkspaceShell,
  HostWorkspaceChromeContext,
  HostWorkspaceChromeProvider,
  SettingGroup,
  SettingRow,
  ToggleSetting,
  OptionChipGroup,
  BatteryPill,
} from './DriverWorkspaceShell.jsx';

export { default as VerticalTravelSlider } from '../components/VerticalTravelSlider.jsx';
export { default as InlineNumberBadge } from '../components/InlineNumberBadge.jsx';
export { default as KeyTravelIndicator } from '../components/KeyTravelIndicator.jsx';
export { default as MagneticSwitchVisualizer } from '../components/MagneticSwitchVisualizer.jsx';
export {
  default as AdvancedKeyDemoStage,
  ADVANCED_KEY_SCENARIOS,
} from '../components/AdvancedKeyDemoStage.jsx';
export { SegmentedPill } from '../components/ui/SegmentedPill.jsx';
export { LiquidMenuPortal } from '../components/LiquidMenuPortal.jsx';
export {
  LuminousMicroBadge,
  HairlineDivider,
  GlassEffectContainer,
  GlassButton,
} from '../components/ui/LiquidGlass3Primitives.jsx';
export {
  default as SparkKeyPickerDeck,
  SPARK_FULL_104_COORDINATES,
} from './SparkKeyPickerDeck.jsx';

export function HostOverlayPortal({ children }) {
  if (typeof document !== 'undefined' && document?.body && typeof createPortal === 'function') {
    return createPortal(children, document.body);
  }
  return children;
}
