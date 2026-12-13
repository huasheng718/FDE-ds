export interface GlobalContextMenuQuickOption {
  id: string;
  label: string;
  active?: boolean;
  tone?: 'default' | 'amber' | 'blue';
  onSelect: () => void;
}

export interface GlobalContextMenuQuickGroup {
  label?: string;
  columns?: 3 | 4;
  options: GlobalContextMenuQuickOption[];
}

export interface GlobalContextMenuAction {
  id: string;
  label: string;
  tone?: 'default' | 'primary' | 'danger';
  dividerBefore?: boolean;
  onSelect: () => void;
}

export interface GlobalContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  subtitle?: string;
  title: string;
  quickGroups?: GlobalContextMenuQuickGroup[];
  actions: GlobalContextMenuAction[];
}

export type OpenGlobalContextMenuFn = (
  e: React.MouseEvent,
  payload: Omit<GlobalContextMenuState, 'visible' | 'x' | 'y'>,
) => void;
