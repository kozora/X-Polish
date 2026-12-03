export type ContentMessage =
  | { type: 'XP_BOSS'; action: 'on' | 'off' | 'toggle' } // 回复 { boss: boolean }
  | { type: 'XP_GET_STATE' } // 回复 { boss: boolean }

export type BackgroundMessage =
  | { type: 'XP_BOSS_ALL'; action: 'toggle' | 'on' | 'off' } // 回复 { boss: boolean }
  | { type: 'XP_CLEAR_HISTORY_NOW' } // 回复 { deleted: number } | { error: string }
