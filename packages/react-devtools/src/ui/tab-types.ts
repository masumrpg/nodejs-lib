import type { DevToolsStrings } from "../core/i18n";
import type { BubblePosition, DevToolsSlotProps } from "../types";

export interface DefaultTabProps extends DevToolsSlotProps {
  strings: DevToolsStrings;
  shortcut: string | false;
  paletteShortcut: string | false;
  defaultBubble: BubblePosition;
  storageKey: string;
  resetSettings: () => void;
}
