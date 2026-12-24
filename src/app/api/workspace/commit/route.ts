import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import {
  WORKSPACE_COLLECTION_KEYS,
  WorkspaceCollectionKey,
  WorkspaceCollections,
  commitWorkspaceCollections,
} from '@/server/db';

export const dynamic = 'force-dynamic';

import { validMeetings } from '@/types/meetings';

const ALLOWLIST = new Set<string>(WORKSPACE_COLLECTION_KEYS);

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      collections?: Record<string, unknown>;
    };
    const raw = body?.collections;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return NextResponse.json({ error: '无效的提交载荷' }, { status: 400 });
    }

    const keys = Object.keys(raw).filter((k) => ALLOWLIST.has(k)) as WorkspaceCollectionKey[];
    if (keys.length === 0) {
      return NextResponse.json({ error: '无有效的数据集合' }, { status: 400 });
    }
    // 知识目录由 fde-agent 仓库同步维护（POST /api/knowledge、/api/knowledge/sync），
    // 不允许旧的客户端快照通过通用提交覆盖服务端同步结果。
    if (keys.includes('knowledgeLayers')) {
      return NextResponse.json({ error: '知识目录由 fde-agent 仓库同步维护，请使用知识库接口' }, { status: 409 });
    }

    if (auth.user.role === 'bp_viewer') {
      const nonNotifKeys = keys.filter((k) => k !== 'notifications');
      if (nonNotifKeys.length > 0) {
        return NextResponse.json(
          { error: '业务方只读账号无权修改工作区数据' },
          { status: 403 },
        );
      }
    }

    const sanitized: Partial<WorkspaceCollections> = {};
    for (const key of keys) {
      const val = raw[key];
      if (!Array.isArray(val)) {
        return NextResponse.json(
          { error: `集合 ${key} 格式必须为数组` },
          { status: 400 },
        );
      }
      if (key === 'meetings' && !validMeetings(val)) {
        return NextResponse.json({ error: '会议记录格式错误或编号重复' }, { status: 400 });
      }
      (sanitized as Record<string, unknown>)[key] = val;
    }

    commitWorkspaceCollections(sanitized);
    return NextResponse.json({ ok: true, committedKeys: keys });
  } catch {
    return NextResponse.json({ error: '写入数据库失败' }, { status: 500 });
  }
}
