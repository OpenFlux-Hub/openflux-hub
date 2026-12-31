import React, { useId } from 'react';
import {
  ROG_20TH_VIEWBOX,
  buildRog20thEmblemDefs,
  buildRog20thEmblemGroup,
} from '../theme/rog20thSvg.js';

/**
 * Pure-Web High-DPI SVG Emblem for the ROG 20th Anniversary theme card & badges.
 * Renders the authentic hollow chamfered "20", split 48.5° gold slash,
 * "ANNIVERSARY" wordmark, and sub-pixel smooth ROG Eye vector silhouette.
 */
export function Rog20thEmblem({ className = 'w-24 h-12', watermark = false }) {
  const rawId = useId();
  const uid = `rog20-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const innerMarkup = `<defs>${buildRog20thEmblemDefs(uid)}</defs>${buildRog20thEmblemGroup(uid, { watermark })}`;

  return (
    <svg
      viewBox={ROG_20TH_VIEWBOX}
      className={className}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: innerMarkup }}
    />
  );
}

export default Rog20thEmblem;
