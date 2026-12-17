import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Mic,
  Pencil,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { FdeProject, FdeTask, MeetingRecord, MeetingType } from '../types/fde';
import { meetingLabels, validMeetingSourceUrl } from '../types/meetings';
import MDEditor from '@uiw/react-md-editor';
import '@uiw/react-md-editor/markdown-editor.css';
import '@uiw/react-markdown-preview/markdown.css';
import { InputBase } from '@/components/base/input/input';
import { cx } from '@/utils/cx';
import { AnimatePresence, motion } from 'motion/react';
import { describeMicrophoneError } from '@/utils/recording';

interface Props {
  meetings: MeetingRecord[];
  projects: FdeProject[];
  tasks: FdeTask[];
  setMeetings: Dispatch<SetStateAction<MeetingRecord[]>>;
  readOnly: boolean;
}

const fieldClass =
  'w-full px-3 py-2 text-xs bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600';
const labelClass = 'block text-xs font-medium text-text-secondary mb-1';
const secondaryButton =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default hover:bg-background-secondary-default border border-border-button-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const primaryButton =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const fileInputClass =
  'w-full text-xs text-text-secondary file:mr-2 file:rounded-md file:border-0 file:bg-accent-50 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-accent-700 hover:file:bg-accent-100 cursor-pointer';

const types = Object.keys(meetingLabels) as MeetingType[];
const sourceLabels = {
  manual: '手动记录',
  ima: 'IMA 听记导入/绑定',
  dingtalk: '钉钉听记导入/绑定',
  file: '文件导入',
} as const;
const sortKey = (m: MeetingRecord) => `${m.date} ${m.startTime || ''} ${m.createdAt}`;

export default function MeetingsView({
  meetings,
  projects,
  tasks,
  readOnly,
  setMeetings,
}: Props) {
  const [filter, setFilter] = useState<MeetingType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<MeetingRecord | 'new' | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedSource, setSelectedSource] =
    useState<MeetingRecord['source']>('manual');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [draftType, setDraftType] = useState<MeetingType>('weekly');
  const [draftDate, setDraftDate] = useState('');
  const [recordingAsset, setRecordingAsset] = useState<{
    url: string;
    name: string;
    blob: Blob;
  } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{
    start: () => void;
    stop: () => void;
    onresult:
      | ((event: {
          resultIndex: number;
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void)
      | null;
    onerror: ((event: { error: string }) => void) | null;
  } | null>(null);

  const initial = editing && editing !== 'new' ? editing : null;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

  useEffect(() => {
    if (!editing) return;
    setSelectedSource(initial?.source ?? 'manual');
    setDraftType(initial?.type ?? 'weekly');
    setDraftDate(initial?.date ?? today);
    setDraftNotes(initial?.notes ?? '');
    setRecordingStatus('');
    setRecordingError(null);
  }, [editing]);

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeEditor();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing]);

  useEffect(
    () => () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (recordingAsset?.url) URL.revokeObjectURL(recordingAsset.url);
    },
    [recordingAsset?.url],
  );

  const projectNames = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects],
  );
  const taskNames = useMemo(
    () => new Map(tasks.map((t) => [t.id, t.title])),
    [tasks],
  );

  const sortedMeetings = useMemo(
    () => [...meetings].sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
    [meetings],
  );

  const summary = useMemo(() => {
    const total = meetings.length;
    const linked = meetings.filter((m) => Boolean(m.projectId || m.taskId)).length;
    const external = meetings.filter((m) => m.source !== 'manual').length;
    const manual = meetings.filter((m) => m.source === 'manual').length;
    const usedTypes = new Set(meetings.map((m) => m.type)).size;
    return {
      total,
      linked,
      linkRate: total > 0 ? Math.round((linked / total) * 100) : 0,
      external,
      manual,
      usedTypes,
      latest: sortedMeetings[0],
    };
  }, [meetings, sortedMeetings]);

  const shown = useMemo(
    () =>
      meetings
        .filter(
          (m) =>
            (filter === 'all' || m.type === filter) &&
            [
              m.title,
              m.notes,
              ...m.attendees,
              projectNames.get(m.projectId || ''),
              taskNames.get(m.taskId || ''),
              m.sourceUrl,
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
    [meetings, filter, query, projectNames, taskNames],
  );

  function closeEditor() {
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recorderRef.current = null;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsRecording(false);
    setRecordingAsset((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setRecordingStatus('');
    setRecordingError(null);
    setEditing(null);
    setDraftNotes('');
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    const stamp = new Date().toISOString();
    const type = draftType;
    const source = selectedSource;
    const sourceUrl = value('sourceUrl') || undefined;
    if (!type || !meetingLabels[type]) {
      window.alert('请选择会议类型');
      return;
    }
    if (sourceUrl && !validMeetingSourceUrl(sourceUrl)) {
      window.alert(
        '目前仅接受受支持的 IMA 或钉钉听记 HTTPS 记录链接；其他平台请导入文字文件或直接粘贴纪要。',
      );
      return;
    }
    const file = form.get('transcriptFile');
    const sourceFileName =
      source === 'file' && file instanceof File && file.size > 0
        ? file.name
        : source === 'file'
          ? initial?.sourceFileName
          : undefined;
    const notes = draftNotes.trim();
    if (!notes) {
      window.alert('会议纪要不能为空，请粘贴、录音转写或导入纪要内容。');
      return;
    }
    const firstLine =
      notes
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean) || '';
    const title = firstLine.slice(0, 150) || '未命名会议纪要';
    const record: MeetingRecord = {
      id: initial?.id ?? `meeting-${stamp}-${Math.random().toString(36).slice(2)}`,
      title,
      type,
      date: value('date') || draftDate || stamp.slice(0, 10),
      startTime: value('time') || undefined,
      durationMinutes: Number(value('duration')) || undefined,
      attendees: [
        ...new Set(
          value('people')
            .split(/[,，、;；]/)
            .map((v) => v.trim())
            .filter(Boolean),
        ),
      ],
      source,
      sourceUrl,
      sourceFileName,
      notes,
      taskId: value('task') || undefined,
      projectId: value('project') || undefined,
      createdAt: initial?.createdAt ?? stamp,
      updatedAt: stamp,
    };
    setMeetings((prev) => [record, ...prev.filter((m) => m.id !== record.id)]);
    setQuery('');
    if (filter !== 'all') setFilter(record.type);
    closeEditor();
  }

  async function startRecording() {
    if (!window.isSecureContext) {
      setRecordingStatus('');
      setRecordingError(
        '当前页面不是安全上下文，浏览器禁止使用麦克风。请通过 http://localhost 或 HTTPS 访问后重试。',
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordingStatus('');
      setRecordingError('当前浏览器不支持录音，请导入纪要文件或更换浏览器。');
      return;
    }
    setRecordingStatus('正在请求麦克风权限...');
    setRecordingError(null);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstart = () => {
        setIsRecording(true);
        setRecordingStatus('正在录音；识别文字会实时追加到纪要正文。');
      };
      const SpeechApi = (
        window as unknown as {
          SpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>;
          webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>;
        }
      ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => NonNullable<
              typeof recognitionRef.current
            >;
          }
        ).webkitSpeechRecognition;
      if (SpeechApi) {
        const recognition = new SpeechApi();
        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .slice(event.resultIndex)
            .map((result) => result[0]?.transcript ?? '')
            .join('');
          if (transcript) {
            setDraftNotes(
              (value) =>
                value + (value && !value.endsWith('\n') ? '\n' : '') + transcript,
            );
          }
        };
        recognition.onerror = (event) =>
          setRecordingStatus(
            `语音识别错误：${event.error}。仍可下载录音后导入转写文本。`,
          );
        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          setRecordingStatus('浏览器语音识别启动失败；已录音，可下载后导入听记文字。');
        }
      } else {
        setRecordingStatus(
          '浏览器不支持实时语音转文字；录音仍可完成，之后可下载并导入转写文本。',
        );
      }
      recorder.onstop = () => {
        setIsRecording(false);
        recognitionRef.current?.stop();
        recognitionRef.current = null;
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
        const name = `meeting-recording-${Date.now()}.${extension}`;
        const audioUrl = URL.createObjectURL(blob);
        setRecordingStatus(
          `录音完成（${Math.round(blob.size / 1024)} KB）。录音未上传服务器，可在下方播放或下载。`,
        );
        setRecordingAsset({ url: audioUrl, name, blob });
      };
      recorder.start(1000);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      recorderRef.current = null;
      setIsRecording(false);
      setRecordingStatus('');
      setRecordingError(describeMicrophoneError(error));
    }
  }

  function stopRecording() {
    recognitionRef.current?.stop();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  async function importTextFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !/\.(txt|md|vtt|srt)$/i.test(file.name)) {
      window.alert('请上传不超过 5 MB 的 TXT、MD、VTT 或 SRT 会议文字文件。音频文件暂不支持直接转写。');
      event.target.value = '';
      return;
    }
    const text = await file.text();
    setDraftNotes(text);
    setSelectedSource('file');
    event.target.value = '';
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-4" data-testid="meetings-view">
      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">会议纪要总数</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summary.total} 篇
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              覆盖 {summary.usedTypes} 类会议
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">已关联项目 / 任务</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-accent-600">
              {summary.linked} 篇
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              关联率 {summary.linkRate}%
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">外部听记 / 文件导入</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-status-cyan-text">
              {summary.external} 篇
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              手动记录 {summary.manual} 篇
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">最近会议</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summary.latest ? summary.latest.date : '—'}
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              {summary.latest
                ? `${meetingLabels[summary.latest.type]} · ${summary.latest.attendees.length} 人参会`
                : '暂无纪要'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
            role="tablist"
            aria-label="会议类型筛选"
          >
            {(['all', ...types] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={filter === t}
                onClick={() => setFilter(t)}
                className={cx(
                  'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  filter === t
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {t === 'all' ? '全部纪要' : meetingLabels[t]}
              </button>
            ))}
          </div>
          {readOnly && (
            <span className="inline-flex items-center rounded-md border border-separator-border bg-background-secondary-default px-2 py-1 text-[11px] text-text-tertiary">
              只读模式
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InputBase
            type="text"
            size="small"
            aria-label="搜索纪要"
            leadingIcon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索标题、正文、参会人..."
            fieldClassName="w-64"
            data-testid="meeting-search-input"
          />
          {!readOnly && (
            <button
              type="button"
              data-testid="open-add-meeting-btn"
              onClick={() => setEditing('new')}
              className={primaryButton}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增纪要</span>
            </button>
          )}
        </div>
      </div>

      {/* Meeting Ledger */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border-button-default flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-4 h-4 text-accent-600" />
            <h2 className="text-sm font-semibold text-text-primary">会议纪要台账</h2>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              {shown.length} 条
            </span>
          </div>
          <p className="text-[11px] text-text-tertiary">
            记录、导入并关联会议纪要。IMA 与钉钉听记当前为手动绑定或导入，不会自动拉取第三方内容。
          </p>
        </div>

        {shown.length === 0 ? (
          <div role="status" className="px-4 py-12 text-center text-xs text-text-tertiary">
            {meetings.length
              ? '没有匹配的纪要，请更换筛选条件。'
              : readOnly
                ? '暂无会议纪要。'
                : '暂无纪要。可粘贴会议记录或导入 IMA / 钉钉听记文本。'}
          </div>
        ) : (
          <div className="divide-y divide-separator-border">
            <AnimatePresence initial={false}>
            {shown.map((m) => {
              const projectName = m.projectId
                ? projectNames.get(m.projectId) || '已移除'
                : null;
              const taskTitle = m.taskId
                ? taskNames.get(m.taskId) || '已移除'
                : null;
              const isExpanded = expandedIds.has(m.id);
              const longNotes =
                m.notes.length > 240 || m.notes.split('\n').length > 4;
              return (
                <motion.article
                  key={m.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  data-testid={`meeting-row-${m.id}`}
                  className="p-5 hover:bg-background-secondary-default/60 transition-colors"
                >
                  <div className="grid gap-3 md:grid-cols-[8rem_minmax(0,1fr)_auto]">
                    <div className="text-xs text-text-secondary font-mono-tabular">
                      <time
                        dateTime={m.date}
                        className="block font-semibold text-text-primary"
                      >
                        {m.date}
                      </time>
                      <span className="block mt-0.5 text-text-tertiary">
                        {m.startTime || '时间未记录'}
                        {m.durationMinutes ? ` · ${m.durationMinutes} 分钟` : ''}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-md border border-accent-200 bg-accent-50 px-2 py-0.5 text-[11px] font-medium text-accent-700">
                          {meetingLabels[m.type]}
                        </span>
                        <h3 className="text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">
                          {m.title}
                        </h3>
                      </div>

                      <div className="text-xs leading-6 text-text-secondary">
                        <p
                          className={cx(
                            'whitespace-pre-wrap [overflow-wrap:anywhere]',
                            longNotes && !isExpanded && 'line-clamp-4',
                          )}
                        >
                          {m.notes}
                        </p>
                        {longNotes && (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(m.id)}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                            <span>{isExpanded ? '收起' : '展开全文'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-tertiary">
                        {m.attendees.length > 0 && (
                          <span>参会：{m.attendees.join('、')}</span>
                        )}
                        {projectName && <span>项目：{projectName}</span>}
                        {taskTitle && <span>任务：{taskTitle}</span>}
                        <span>
                          {sourceLabels[m.source] || sourceLabels.manual}
                          {m.sourceFileName ? `：${m.sourceFileName}` : ''}
                        </span>
                        {m.sourceUrl && (
                          <a
                            className="text-accent-600 hover:text-accent-700 underline"
                            href={m.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            打开听记来源
                          </a>
                        )}
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-start gap-1.5">
                        <button
                          type="button"
                          aria-label={`编辑纪要 ${m.title}`}
                          onClick={() => setEditing(m)}
                          className={cx(secondaryButton, 'px-2.5 py-1 text-[11px]')}
                        >
                          <Pencil className="w-3 h-3" />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`删除纪要 ${m.title}`}
                          onClick={() => {
                            if (
                              window.confirm(
                                `删除会议纪要「${m.title}」？关联项目、任务和第三方原记录不会被删除。`,
                              )
                            ) {
                              setMeetings((prev) =>
                                prev.filter((item) => item.id !== m.id),
                              );
                            }
                          }}
                          className="p-1.5 text-text-tertiary hover:text-text-error-primary hover:bg-background-tertiary-error/60 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <AnimatePresence>
      {editing && !readOnly && (
        <motion.div
          key="meeting-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="meeting-heading"
          data-testid="meeting-modal"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8, filter: 'blur(4px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.97, y: 4, filter: 'blur(2px)' }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            className="bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2
                  id="meeting-heading"
                  className="text-base font-semibold text-text-primary"
                >
                  {initial ? '编辑纪要' : '新增纪要'}
                </h2>
                <p className="mt-0.5 text-xs text-text-tertiary">
                  标题会从纪要正文第一行自动提取
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                aria-label="关闭"
                className="p-1.5 text-text-tertiary hover:text-text-secondary hover:bg-background-tertiary-default rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={submit}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="p-5 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)] text-xs">
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label
                      htmlFor="meeting-markdown-editor"
                      className={labelClass}
                    >
                      会议纪要正文（Markdown，必填）
                    </label>
                    <div
                      data-color-mode="light"
                      className="meeting-md-editor min-h-72 min-w-0 flex-1 overflow-hidden rounded-lg"
                    >
                      <MDEditor
                        value={draftNotes}
                        onChange={(value) => setDraftNotes(value ?? '')}
                        textareaProps={{
                          id: 'meeting-markdown-editor',
                          name: 'notes',
                          required: true,
                          'aria-label': '会议纪要 Markdown 正文',
                          placeholder:
                            '# 会议主题\n\n## 讨论要点\n- \n\n## 决议\n- \n\n## 行动项\n- 负责人：；截止日期：',
                        }}
                        preview="edit"
                        height={480}
                        visibleDragbar={false}
                      />
                    </div>
                    <p className="text-[11px] font-normal text-text-tertiary">
                      编辑内容以 Markdown 原文保存，录音识别文本会写入同一编辑器。
                    </p>
                  </div>
                </div>

                <aside className="min-w-0 rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-text-primary">
                    导入与可选信息
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <label className="block">
                      <span className={labelClass}>会议类型（必填）</span>
                      <select
                        required
                        name="type"
                        className={cx(fieldClass, 'cursor-pointer')}
                        value={draftType}
                        onChange={(event) =>
                          setDraftType(event.target.value as MeetingType)
                        }
                      >
                        {types.map((t) => (
                          <option key={t} value={t}>
                            {meetingLabels[t]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <fieldset className="col-span-full min-w-0 sm:col-span-2 lg:col-span-1">
                      <legend className={labelClass}>纪要来源</legend>
                      <div
                        className="flex flex-wrap gap-x-3 gap-y-1.5"
                        role="radiogroup"
                        aria-label="选择纪要来源"
                      >
                        {Object.entries(sourceLabels).map(([key, label]) => (
                          <label
                            key={key}
                            className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 text-xs text-text-secondary"
                          >
                            <input
                              type="radio"
                              name="source-choice"
                              value={key}
                              checked={selectedSource === key}
                              onChange={() =>
                                setSelectedSource(key as MeetingRecord['source'])
                              }
                              className="size-3.5 accent-accent-600"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    {selectedSource === 'manual' && (
                      <div className="col-span-full sm:col-span-2 lg:col-span-1 space-y-2 rounded-lg border border-border-button-default bg-background-primary-default p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className={cx(
                              secondaryButton,
                              isRecording &&
                                'bg-background-tertiary-error/60 text-text-destructive border-border-error-default/50',
                            )}
                            aria-pressed={isRecording}
                            onClick={() =>
                              isRecording ? stopRecording() : void startRecording()
                            }
                          >
                            {isRecording ? (
                              <>
                                <Square className="w-3.5 h-3.5" />
                                停止录音
                              </>
                            ) : (
                              <>
                                <Mic className="w-3.5 h-3.5" />
                                直接录音
                              </>
                            )}
                          </button>
                          {!isRecording && (
                            <span className="text-[11px] text-text-tertiary">
                              录音需允许麦克风权限；支持的浏览器会同步识别为文字。
                            </span>
                          )}
                        </div>
                        {recordingStatus && (
                          <p
                            role="status"
                            aria-live="polite"
                            className="text-[11px] text-text-tertiary"
                          >
                            {recordingStatus}
                          </p>
                        )}
                        <AnimatePresence>
                          {recordingError && (
                            <motion.div
                              role="alert"
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.2 }}
                              className="rounded-md border border-border-error-default/50 bg-background-tertiary-error/40 px-2.5 py-2 text-[11px] leading-relaxed text-text-error-primary"
                            >
                              {recordingError}
                            </motion.div>
                          )}
                        </AnimatePresence>
                        {recordingAsset && (
                          <div className="flex flex-wrap items-center gap-2">
                            <audio
                              controls
                              preload="metadata"
                              src={recordingAsset.url}
                              className="h-10 max-w-full"
                            />
                            <a
                              className={cx(secondaryButton, 'px-2.5 py-1 text-[11px]')}
                              href={recordingAsset.url}
                              download={recordingAsset.name}
                            >
                              下载录音
                            </a>
                            <button
                              type="button"
                              className={cx(secondaryButton, 'px-2.5 py-1 text-[11px]')}
                              onClick={() => {
                                URL.revokeObjectURL(recordingAsset.url);
                                setRecordingAsset(null);
                              }}
                            >
                              移除录音
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedSource === 'manual' && (
                      <label className="block">
                        <span className={labelClass}>或导入纪要文件</span>
                        <input
                          type="file"
                          name="manualTranscriptFile"
                          accept=".txt,.md,.vtt,.srt,text/plain,text/markdown,text/vtt,application/x-subrip"
                          onChange={importTextFile}
                          className={fileInputClass}
                        />
                      </label>
                    )}

                    {selectedSource === 'file' && (
                      <label className="block">
                        <span className={labelClass}>选择纪要文件</span>
                        <input
                          type="file"
                          name="transcriptFile"
                          accept=".txt,.md,.vtt,.srt,text/plain,text/markdown,text/vtt,application/x-subrip"
                          onChange={importTextFile}
                          className={fileInputClass}
                        />
                        <span className="mt-1 block text-[11px] font-normal text-text-tertiary">
                          支持 TXT、MD、VTT、SRT，最大 5 MB。
                        </span>
                        <input
                          type="hidden"
                          name="sourceFileName"
                          value={initial?.sourceFileName ?? ''}
                          readOnly
                        />
                      </label>
                    )}

                    {(selectedSource === 'ima' ||
                      selectedSource === 'dingtalk') && (
                      <label className="block">
                        <span className={labelClass}>
                          {selectedSource === 'ima' ? 'IMA 听记链接' : '钉钉听记链接'}
                        </span>
                        <input
                          type="url"
                          name="sourceUrl"
                          className={fieldClass}
                          placeholder="粘贴 HTTPS 分享链接"
                          defaultValue={
                            initial?.source === selectedSource
                              ? initial.sourceUrl
                              : ''
                          }
                        />
                        <span className="mt-1 block text-[11px] font-normal text-text-tertiary">
                          仅保存绑定链接，系统不会自动同步听记正文。
                        </span>
                      </label>
                    )}

                    <label className="block">
                      <span className={labelClass}>会议日期（可选）</span>
                      <input
                        type="date"
                        name="date"
                        className={cx(fieldClass, 'font-mono-tabular')}
                        value={draftDate || today}
                        onChange={(event) => setDraftDate(event.target.value)}
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className={labelClass}>开始时间</span>
                        <input
                          type="time"
                          name="time"
                          className={cx(fieldClass, 'font-mono-tabular')}
                          defaultValue={initial?.startTime}
                        />
                      </label>
                      <label className="block">
                        <span className={labelClass}>时长（分钟）</span>
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          name="duration"
                          className={cx(fieldClass, 'font-mono-tabular')}
                          defaultValue={initial?.durationMinutes}
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className={labelClass}>参会人</span>
                      <input
                        name="people"
                        className={fieldClass}
                        placeholder="可选，多人用顿号分隔"
                        defaultValue={initial?.attendees.join('、')}
                      />
                    </label>

                    <label className="block">
                      <span className={labelClass}>关联项目</span>
                      <select
                        name="project"
                        className={cx(fieldClass, 'cursor-pointer')}
                        defaultValue={initial?.projectId ?? ''}
                      >
                        <option value="">不关联项目</option>
                        {projects.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className={labelClass}>关联任务</span>
                      <select
                        name="task"
                        className={cx(fieldClass, 'cursor-pointer')}
                        defaultValue={initial?.taskId ?? ''}
                      >
                        <option value="">不关联任务</option>
                        {tasks.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </aside>
              </div>

              <div className="px-5 py-3.5 border-t border-border-button-default flex justify-end gap-2 shrink-0">
                <button type="button" className={secondaryButton} onClick={closeEditor}>
                  取消
                </button>
                <button type="submit" className={primaryButton} data-testid="save-meeting-btn">
                  保存纪要
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
