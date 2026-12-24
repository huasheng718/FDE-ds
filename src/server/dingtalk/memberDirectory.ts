import type { DatabaseSync } from 'node:sqlite';
import type { FdeMember } from '../../types/fde';

/** Minimal member shape needed when auto-registering a DingTalk group member. */
export interface AutoMemberInput {
  dingtalkId?: string;
  name: string;
  nick?: string;
  role?: string;
}

export interface AutoRegisteredMember {
  memberId: string;
  created: boolean;
}

const DEFAULT_ROLE = '钉钉群成员 · 待补充岗位';
const DEFAULT_SPECIALTY = '待补充专业方向';
const DEFAULT_MOLE_TITLE = '待分配鼹';

/**
 * Temporary member id derived from the stable DingTalk open id. The same person
 * always maps to the same id so repeated daily syncs never duplicate members,
 * and renaming the group nickname does not create a second member.
 */
export function dingtalkMemberId(input: Pick<AutoMemberInput, 'dingtalkId' | 'name' | 'nick'>): string {
  const source = (input.dingtalkId ?? '').trim() || `${input.name}|${input.nick ?? ''}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fde-dt-${hash.toString(16)}`;
}

function nextSortOrder(db: DatabaseSync): number {
  const row = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max FROM members').get() as
    | { max: number }
    | undefined;
  return Number(row?.max ?? -1) + 1;
}

/**
 * Find an existing member for a DingTalk group user, or insert a temporary one
 * with safe placeholder profile fields that can be completed later through the
 * member workbench.
 */
export function findOrCreateDingTalkMember(
  db: DatabaseSync,
  input: AutoMemberInput,
): AutoRegisteredMember {
  const memberId = dingtalkMemberId(input);
  const existing = db
    .prepare('SELECT id FROM members WHERE id = ? OR name = ? LIMIT 1')
    .get(memberId, input.name) as { id: string } | undefined;
  if (existing) {
    return { memberId: existing.id, created: false };
  }

  const index = nextSortOrder(db);
  const extraIndex = Math.max(0, index - 7);
  const col = extraIndex % 3;
  const row = Math.floor(extraIndex / 3);
  const gx = 1020 + col * 240;
  const gy = 630 - row * 180;
  const role = input.role?.trim() || DEFAULT_ROLE;
  const member: FdeMember = {
    id: memberId,
    name: input.name,
    initials: input.name.slice(0, 1),
    teamGroup: 'AI 项目组',
    role,
    specialty: DEFAULT_SPECIALTY,
    mode: '远程联调',
    employmentStatus: 'active',
    joinedDate: new Date().toISOString().slice(0, 10),
    moleTitle: DEFAULT_MOLE_TITLE,
    moleVariant: 'sapper',
    homeZone: `${input.name}街区 · 待建档`,
    knowledgeContributed: 0,
    capacityHours: 40,
    gridPos: { x: gx, y: gy },
    zoneBox: { x: gx - 90, y: gy - 60, width: 220, height: 170 },
    resourceMinePos: { x: gx + 80, y: gy + 70 },
    resourceMineName: `${input.name}资料站`,
    primaryKnowledgeLayerId: 'tech-docs',
    throughputHistory: [0, 0, 0, 0, 0, 0],
  };

  db.prepare(`
    INSERT INTO members (
      id, name, initials, team_group, role, specialty, mode, employment_status,
      joined_date, resigned_date, mole_title, mole_variant, home_zone,
      knowledge_contributed, capacity_hours, grid_pos_json, zone_box_json,
      resource_mine_pos_json, resource_mine_name, primary_knowledge_layer_id,
      throughput_history_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    member.id,
    member.name,
    member.initials,
    member.teamGroup,
    member.role,
    member.specialty,
    member.mode,
    member.employmentStatus ?? 'active',
    member.joinedDate ?? null,
    null,
    member.moleTitle,
    member.moleVariant,
    member.homeZone,
    member.knowledgeContributed,
    member.capacityHours,
    JSON.stringify(member.gridPos),
    JSON.stringify(member.zoneBox),
    JSON.stringify(member.resourceMinePos),
    member.resourceMineName,
    member.primaryKnowledgeLayerId,
    JSON.stringify(member.throughputHistory),
    index,
  );

  // Give the new member a blank dossier so detail views can open without a crash.
  const dossierCount = (
    db.prepare('SELECT COUNT(*) AS count FROM member_dossiers').get() as { count: number } | undefined
  )?.count ?? 0;
  db.prepare(`
    INSERT OR IGNORE INTO member_dossiers (
      member_id, initial_profile_json, current_rank, target_rank,
      target_promotion_window, specialty_direction, capability_gaps_json,
      mentor_name, mentor_role, mentoring_cadence, study_plan_json,
      practical_plan_json, achievements_json, evaluations_json,
      crystal_records_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    member.id,
    JSON.stringify({
      joinedDate: member.joinedDate ?? '',
      background: '钉钉日报同步临时登记，等待补全成员档案。',
      entryStrengths: [],
      initialModeSummary: '临时成员',
    }),
    'FDE-L1 · 入门 FDE',
    'FDE-L2 · 独立交付工程师',
    '待定',
    DEFAULT_SPECIALTY,
    JSON.stringify([]),
    '待指定导师',
    '待指定',
    '待定',
    JSON.stringify([]),
    JSON.stringify([]),
    JSON.stringify([]),
    JSON.stringify([]),
    JSON.stringify([]),
    dossierCount,
  );

  return { memberId, created: true };
}

/** Build the DingTalk member identity from a report header plus group directory. */
export function resolveDingTalkIdentity(params: {
  sender: string;
  headerName?: string;
  directory: Array<{ name: string; nick?: string; openDingtalkId?: string; role?: string }>;
}): AutoMemberInput {
  const { sender, headerName, directory } = params;
  const normalizedSender = sender.trim();
  const headerBase = (headerName ?? '').trim();
  const fromHeader = headerBase.match(/^([^（(]+)[（(]([^）)]+)[）)]$/);
  const headerReal = fromHeader?.[1]?.trim();
  const headerNick = fromHeader?.[2]?.trim();

  // Try sender nick first (most messages), then real name / header candidates.
  const candidates = [normalizedSender, headerNick, headerReal, headerBase].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const match = directory.find(
      (u) =>
        (u.nick && u.nick === candidate) ||
        u.name === candidate ||
        (u.nick && u.nick === headerNick) ||
        (headerReal && u.name === headerReal),
    );
    if (match) {
      return {
        dingtalkId: match.openDingtalkId,
        name: match.nick || match.name,
        nick: match.nick,
        role: match.role === '群主' ? '钉钉群主 · 待补充岗位' : DEFAULT_ROLE,
      };
    }
  }

  return {
    name: normalizedSender || headerNick || headerReal || '钉钉成员',
    nick: headerNick || undefined,
    role: DEFAULT_ROLE,
  };
}

export function mapHeaderToKnownMember(
  headerName: string | undefined,
  members: FdeMember[],
): FdeMember | undefined {
  if (!headerName) return undefined;
  const base = headerName.trim();
  const wrapped = base.match(/^([^（(]+)[（(]([^）)]+)[）)]$/);
  const real = wrapped?.[1]?.trim();
  const nick = wrapped?.[2]?.trim();
  const candidates = [base, real, nick].filter(Boolean) as string[];
  return members.find((m) => candidates.includes(m.name));
}
