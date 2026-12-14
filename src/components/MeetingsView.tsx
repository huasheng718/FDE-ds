import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { Bold, CalendarDays, Heading2, List, Mic, MicOff, Pencil, Plus, Quote, Square, Trash2, X } from 'lucide-react';
import type { FdeProject, FdeTask, MeetingRecord, MeetingType } from '../types/fde';
import { meetingLabels, validMeetingSourceUrl } from '../types/meetings';
import { formatMarkdownSelection, type MarkdownAction } from './meetingsMarkdown';

interface Props { meetings: MeetingRecord[]; projects: FdeProject[]; tasks: FdeTask[]; setMeetings: Dispatch<SetStateAction<MeetingRecord[]>>; readOnly: boolean; }
const field = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm';
const button = 'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-slate-100';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer';
const types = Object.keys(meetingLabels) as MeetingType[];
const sourceLabels = { manual: '手动记录', ima: 'IMA 听记导入/绑定', dingtalk: '钉钉听记导入/绑定', file: '文件导入' } as const;
const sortKey = (m: MeetingRecord) => `${m.date} ${m.startTime || ''} ${m.createdAt}`;

export default function MeetingsView({ meetings, projects, tasks, readOnly, setMeetings }: Props) {
  const [filter, setFilter] = useState<MeetingType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<MeetingRecord | 'new' | null>(null);
  const [selectedSource, setSelectedSource] = useState<MeetingRecord['source']>('manual');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftType, setDraftType] = useState<MeetingType>('weekly');
  const [draftDate, setDraftDate] = useState('');
  const [recordingAsset, setRecordingAsset] = useState<{ url: string; name: string; blob: Blob } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ start: () => void; stop: () => void; onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((event: { error: string }) => void) | null } | null>(null);
  const notesRef = useRef<HTMLTextAreaElement | null>(null);
  const [recorderError, setRecorderError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = editing && editing !== 'new' ? editing : null;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  useEffect(() => { if (editing) { setSelectedSource(initial?.source ?? 'manual'); setDraftType(initial?.type ?? 'weekly'); setDraftDate(initial?.date ?? today); setDraftNotes(initial?.notes ?? ''); dialog.current?.showModal(); } }, [editing]);
  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (recordingAsset?.url) URL.revokeObjectURL(recordingAsset.url);
  }, [recordingAsset?.url]);
  const projectNames = useMemo(() => new Map(projects.map(p => [p.id, p.name])), [projects]);
  const taskNames = useMemo(() => new Map(tasks.map(t => [t.id, t.title])), [tasks]);
  const shown = useMemo(() => meetings.filter(m =>
    (filter === 'all' || m.type === filter) && [m.title, m.notes, ...m.attendees, projectNames.get(m.projectId || ''), taskNames.get(m.taskId || ''), m.sourceUrl].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => sortKey(b).localeCompare(sortKey(a))), [meetings, filter, query, projectNames, taskNames]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (readOnly) return;
    const form = new FormData(event.currentTarget); const value = (key: string) => String(form.get(key) ?? '').trim(); const stamp = new Date().toISOString();
    const type = draftType;
    const source = selectedSource; const sourceUrl = value('sourceUrl') || undefined;
    if (!type || !meetingLabels[type]) { window.alert('请选择会议类型'); return; }
    if (sourceUrl && !validMeetingSourceUrl(sourceUrl)) { window.alert('目前仅接受受支持的 IMA 或钉钉听记 HTTPS 记录链接；其他平台请导入文字文件或直接粘贴纪要。'); return; }
    const file = form.get('transcriptFile'); const sourceFileName = source === 'file' && file instanceof File && file.size > 0 ? file.name : source === 'file' ? initial?.sourceFileName : undefined;
    const notes = draftNotes.trim(); if (!notes) { window.alert('会议纪要不能为空，请粘贴、录音转写或导入纪要内容。'); return; }
    const firstLine = notes.split(/\r?\n/).map(line => line.trim()).find(Boolean) || '';
    const title = firstLine.slice(0, 150) || '未命名会议纪要';
    const record: MeetingRecord = { id: initial?.id ?? `meeting-${stamp}-${Math.random().toString(36).slice(2)}`, title, type, date: value('date') || draftDate || stamp.slice(0, 10), startTime: value('time') || undefined, durationMinutes: Number(value('duration')) || undefined, attendees: [...new Set(value('people').split(/[,，、;；]/).map(v => v.trim()).filter(Boolean))], source, sourceUrl, sourceFileName, notes, taskId: value('task') || undefined, projectId: value('project') || undefined, createdAt: initial?.createdAt ?? stamp, updatedAt: stamp };
    setMeetings(prev => [record, ...prev.filter(m => m.id !== record.id)]); setQuery(''); if (filter !== 'all') setFilter(record.type); dialog.current?.close(); setEditing(null);
  }

  function insertMarkdown(action: MarkdownAction) {
    const editor = notesRef.current; if (!editor) return;
    const start = editor.selectionStart; const end = editor.selectionEnd;
    const formatted = formatMarkdownSelection(action, draftNotes.slice(start, end));
    setDraftNotes(draftNotes.slice(0, start) + formatted.before + formatted.selectedText + formatted.after + draftNotes.slice(end));
    requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(start + formatted.before.length, start + formatted.before.length + formatted.selectedText.length); });
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setRecordingStatus('当前浏览器不支持录音，请使用文件导入。'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstart = () => { setIsRecording(true); setRecordingStatus('正在录音；识别文字会实时追加到纪要正文。'); };
      const SpeechApi = (window as unknown as { SpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>; webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current> }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current> }).webkitSpeechRecognition;
      if (SpeechApi) {
        const recognition = new SpeechApi(); recognition.onresult = event => { const transcript = Array.from(event.results).slice(event.resultIndex).map(result => result[0]?.transcript ?? '').join(''); if (transcript) { const textarea = notesRef.current; if (textarea) { const separator = draftNotes && !draftNotes.endsWith('\n') ? '\n' : ''; setDraftNotes(value => value + separator + transcript); } } };
        recognition.onerror = event => setRecordingStatus(`语音识别错误：${event.error}。仍可下载录音后导入转写文本。`); recognitionRef.current = recognition; try { recognition.start(); } catch { setRecordingStatus('浏览器语音识别启动失败；已录音，可下载后导入听记文字。'); }
      } else { setRecordingStatus('浏览器不支持实时语音转文字；录音仍可完成，之后可下载并导入转写文本。'); }
      recorder.onstop = () => {
        setIsRecording(false); recognitionRef.current?.stop(); recognitionRef.current = null; stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
        const name = `meeting-recording-${Date.now()}.${extension}`;
        const audioUrl = URL.createObjectURL(blob);
        setRecordingStatus(`录音完成（${Math.round(blob.size / 1024)} KB）。录音未上传服务器，可在下方播放或下载。`);
        setRecordingAsset({ url: audioUrl, name, blob });
      };
      recorder.start(1000);
    } catch (error) { setRecordingStatus(error instanceof Error ? error.message : '无法访问麦克风，请检查浏览器权限。'); }
  }

  function stopRecording() {
    recognitionRef.current?.stop();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  async function importTextFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !/\.(txt|md|vtt|srt)$/i.test(file.name)) { window.alert('请上传不超过 5 MB 的 TXT、MD、VTT 或 SRT 会议文字文件。音频文件暂不支持直接转写。'); event.target.value = ''; return; }
    const text = await file.text(); const form = event.target.form; if (!form) return;
    setDraftNotes(text);
    setSelectedSource('file');
    event.target.value = '';
  }

  return <section className='min-w-0 rounded-xl border border-slate-200 bg-white text-slate-900'>
    <header className='flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5'><h2 className='flex items-center gap-2 text-lg font-semibold'><CalendarDays className='size-5 text-blue-700'/>会议纪要</h2>{readOnly ? <span>只读</span> : <button className={primary} onClick={() => setEditing('new')}><Plus size={16}/>新增纪要</button>}</header>
    <p className='px-4 pb-3 text-sm text-slate-600'>记录、导入并关联会议纪要。IMA 与钉钉听记当前为手动绑定或导入，不会自动拉取第三方内容。</p>
    <div className='flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pb-4'><div className='flex flex-wrap gap-1' role='group' aria-label='会议类型筛选'>{(['all', ...types] as const).map(t => <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)} className={`${button} aria-pressed:bg-blue-50 aria-pressed:text-blue-800`}>{t === 'all' ? '全部' : meetingLabels[t]}</button>)}</div><input className={`${field} sm:max-w-xs`} type='search' aria-label='搜索纪要' placeholder='搜索标题、正文、参会人、项目或任务' value={query} onChange={e => setQuery(e.target.value)}/></div>
    {!shown.length && <p role='status' className='p-10 text-center text-sm text-slate-600'>{meetings.length ? '没有匹配的纪要，请更换筛选条件。' : readOnly ? '暂无会议纪要。' : '暂无纪要。可粘贴会议记录或导入 IMA / 钉钉听记文本。'}</p>}
    {shown.map(m => <article key={m.id} className='grid gap-3 border-b border-slate-100 p-5 last:border-0 md:grid-cols-[7rem_1fr_auto]'><div className='text-sm tabular-nums text-slate-600'><time>{m.date} {m.startTime}</time>{m.durationMinutes && <span className='block'>{m.durationMinutes} 分钟</span>}</div><div className='min-w-0 space-y-2 [overflow-wrap:anywhere]'><h3 className='font-semibold'><span className='mr-2 inline-block rounded bg-blue-50 px-2 py-1 text-xs text-blue-800'>{meetingLabels[m.type]}</span>{m.title}</h3><p className='whitespace-pre-wrap text-sm leading-6'>{m.notes}</p>
      <div className='flex flex-wrap gap-3 text-sm text-slate-600'>{m.attendees.length > 0 && <span>参会：{m.attendees.join('、')}</span>}{m.projectId && <span>项目：{projectNames.get(m.projectId) || '已移除'}</span>}{m.taskId && <span>任务：{taskNames.get(m.taskId) || '已移除'}</span>}<span>{sourceLabels[m.source] || sourceLabels.manual}{m.sourceFileName ? `：${m.sourceFileName}` : ''}</span>{m.sourceUrl && <a className='text-blue-700 underline' href={m.sourceUrl} target='_blank' rel='noreferrer'>打开听记来源</a>}</div></div>
      {!readOnly && <div className='flex items-start gap-2'><button className={button} aria-label={`编辑纪要 ${m.title}`} onClick={() => setEditing(m)}><Pencil size={16}/>编辑</button><button className={`${button} text-red-700`} aria-label={`删除纪要 ${m.title}`} onClick={() => { if (window.confirm(`删除会议纪要「${m.title}」？关联项目、任务和第三方原记录不会被删除。`)) setMeetings(prev => prev.filter(item => item.id !== m.id)); }}><Trash2 size={16}/></button></div>}</article>)}
    {editing && !readOnly && <dialog ref={dialog} onClose={() => { setEditing(null); setDraftNotes(''); setRecordingStatus(''); }} aria-labelledby='meeting-heading' className='m-auto max-h-[92dvh] w-[96vw] max-w-6xl overflow-y-auto rounded-xl p-4 text-slate-900 shadow-xl backdrop:bg-slate-900/50 sm:p-5'>
      <form onSubmit={submit} className='grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]'>
        <div className='flex min-w-0 flex-col gap-3'>
          <div className='flex items-center justify-between'><div><h2 id='meeting-heading' className='text-lg font-semibold'>{initial ? '编辑纪要' : '新增纪要'}</h2><p className='mt-1 text-sm text-slate-600'>标题会从纪要正文第一行自动提取</p></div><button type='button' className={button} aria-label='关闭' onClick={() => dialog.current?.close()}><X size={18}/></button></div>
          <label className='flex min-h-72 flex-1 flex-col text-sm font-medium'>会议纪要正文（Markdown，必填）<div className='mt-1 flex flex-wrap gap-1 rounded-t-lg border border-b-0 border-slate-300 bg-slate-50 p-1' role='toolbar' aria-label='Markdown 格式工具'><button type='button' className={button} aria-label='二级标题' title='二级标题' onClick={() => insertMarkdown('heading')}><Heading2 size={17}/></button><button type='button' className={button} aria-label='粗体' title='粗体' onClick={() => insertMarkdown('bold')}><Bold size={17}/></button><button type='button' className={button} aria-label='无序列表' title='无序列表' onClick={() => insertMarkdown('list')}><List size={17}/></button><button type='button' className={button} aria-label='引用' title='引用' onClick={() => insertMarkdown('quote')}><Quote size={17}/></button><button type='button' className={button} aria-label='行内代码' title='行内代码' onClick={() => insertMarkdown('code')}><code className='font-mono text-xs'>`·`</code></button><button type='button' className={`${button} ml-auto`} onClick={() => insertMarkdown('heading')}>Markdown</button></div><textarea ref={notesRef} required name='notes' rows={18} className={`${field} min-h-[24rem] flex-1 resize-y leading-7 font-mono`} value={draftNotes} onChange={event => setDraftNotes(event.target.value)} placeholder={'# 会议主题\n\n## 讨论要点\n- \n\n## 决议\n- \n\n## 行动项\n- 负责人：；截止日期：'}/></label>
        </div>
        <aside className='min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4'>
          <h3 className='text-sm font-semibold text-slate-900'>导入与可选信息</h3>
          <div className='mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1'>
            <label className='text-sm'>会议类型（必填）<select required name='type' className={field} value={draftType} onChange={event => setDraftType(event.target.value as MeetingType)}>{types.map(t => <option key={t} value={t}>{meetingLabels[t]}</option>)}</select></label>
            <fieldset className='col-span-full min-w-0'><legend className='mb-1 text-sm font-medium'>纪要来源</legend><div className='flex flex-wrap gap-x-4 gap-y-1' role='radiogroup' aria-label='选择纪要来源'>{Object.entries(sourceLabels).map(([key,label]) => <label key={key} className='inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-700'><input type='radio' name='source-choice' value={key} checked={selectedSource===key} onChange={()=>setSelectedSource(key as MeetingRecord['source'])} className='size-4 accent-blue-700'/><span>{label}</span></label>)}</div></fieldset>
            {selectedSource === 'manual' && <div className='space-y-2 rounded-lg border border-slate-200 bg-white p-3'><div className='flex flex-wrap items-center gap-2'><button type='button' className={isRecording ? `${button} bg-red-50 text-red-800` : button} aria-pressed={isRecording} onClick={() => isRecording ? stopRecording() : void startRecording()}>{isRecording ? <><Square size={15}/>停止录音</> : <><Mic size={15}/>直接录音</>}</button>{!isRecording && <span className='text-xs text-slate-600'>录音需允许麦克风权限；支持的浏览器会同步识别为文字。</span>}</div>{recordingStatus && <p role='status' aria-live='polite' className='text-xs text-slate-700'>{recordingStatus}</p>}{recordingAsset && <div className='flex flex-wrap items-center gap-2'><audio controls preload='metadata' src={recordingAsset.url} className='h-10 max-w-full'/><a className={button} href={recordingAsset.url} download={recordingAsset.name}>下载录音</a><button type='button' className={button} onClick={() => { URL.revokeObjectURL(recordingAsset.url); setRecordingAsset(null); }}>移除录音</button></div>}</div>}
            {selectedSource === 'manual' && <label className='text-sm'>或导入纪要文件<input type='file' name='manualTranscriptFile' accept='.txt,.md,.vtt,.srt,text/plain,text/markdown,text/vtt,application/x-subrip' onChange={importTextFile} className={field}/></label>}
            {selectedSource === 'file' && <label className='text-sm'>选择纪要文件<input type='file' name='transcriptFile' accept='.txt,.md,.vtt,.srt,text/plain,text/markdown,text/vtt,application/x-subrip' onChange={importTextFile} className={`${field} file:mr-2 file:border-0 file:bg-transparent file:text-sm`}/><span className='mt-1 block text-xs font-normal text-slate-600'>支持 TXT、MD、VTT、SRT，最大 5 MB。</span><input type='hidden' name='sourceFileName' value={initial?.sourceFileName ?? ''} readOnly/></label>}
            {(selectedSource === 'ima' || selectedSource === 'dingtalk') && <label className='text-sm'>{selectedSource === 'ima' ? 'IMA 听记链接' : '钉钉听记链接'}<input type='url' name='sourceUrl' className={field} placeholder='粘贴 HTTPS 分享链接' defaultValue={initial?.source === selectedSource ? initial.sourceUrl : ''}/><span className='mt-1 block text-xs font-normal text-slate-600'>仅保存绑定链接，系统不会自动同步听记正文。</span></label>}
            <label className='text-sm'>会议日期（可选）<input type='date' name='date' className={field} value={draftDate || today} onChange={event => setDraftDate(event.target.value)}/></label>
            <div className='grid grid-cols-2 gap-3'><label className='text-sm'>开始时间<input type='time' name='time' className={field} defaultValue={initial?.startTime}/></label><label className='text-sm'>时长（分钟）<input type='number' min={1} max={1440} name='duration' className={field} defaultValue={initial?.durationMinutes}/></label></div>
            <label className='text-sm'>参会人<input name='people' className={field} placeholder='可选，多人用顿号分隔' defaultValue={initial?.attendees.join('、')}/></label>
            <label className='text-sm'>关联项目<select name='project' className={field} defaultValue={initial?.projectId ?? ''}><option value=''>不关联项目</option>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className='text-sm'>关联任务<select name='task' className={field} defaultValue={initial?.taskId ?? ''}><option value=''>不关联任务</option>{tasks.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
          </div>
          <div className='mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4'><button type='button' className={button} onClick={() => dialog.current?.close()}>取消</button><button className={primary}>保存纪要</button></div>
        </aside>
      </form>
    </dialog>}
  </section>;
}