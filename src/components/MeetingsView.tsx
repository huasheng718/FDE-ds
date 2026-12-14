import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { FdeProject, FdeTask, MeetingRecord, MeetingType } from '../types/fde';
import { meetingLabels, validMeetingSourceUrl } from '../types/meetings';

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
  const dialog = useRef<HTMLDialogElement>(null);
  const initial = editing && editing !== 'new' ? editing : null;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  useEffect(() => { if (editing) dialog.current?.showModal(); }, [editing]);
  const projectNames = useMemo(() => new Map(projects.map(p => [p.id, p.name])), [projects]);
  const taskNames = useMemo(() => new Map(tasks.map(t => [t.id, t.title])), [tasks]);
  const shown = useMemo(() => meetings.filter(m =>
    (filter === 'all' || m.type === filter) && [m.title, m.notes, ...m.attendees, projectNames.get(m.projectId || ''), taskNames.get(m.taskId || ''), m.sourceUrl].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => sortKey(b).localeCompare(sortKey(a))), [meetings, filter, query, projectNames, taskNames]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (readOnly) return;
    const form = new FormData(event.currentTarget); const value = (key: string) => String(form.get(key) ?? '').trim(); const stamp = new Date().toISOString();
    const type = value('type') as MeetingType;
    const source = value('source') as MeetingRecord['source']; const sourceUrl = value('sourceUrl') || undefined;
    if (!type || !meetingLabels[type]) { window.alert('请选择会议类型'); return; }
    if (sourceUrl && !validMeetingSourceUrl(sourceUrl)) { window.alert('目前仅接受受支持的 IMA 或钉钉听记 HTTPS 记录链接；其他平台请导入文字文件或直接粘贴纪要。'); return; }
    const file = form.get('transcriptFile'); const sourceFileName = file instanceof File && file.size > 0 ? file.name : initial?.sourceFileName;
    const notes = value('notes'); if (!notes) { window.alert('会议纪要不能为空，请粘贴或导入纪要内容。'); return; }
    const firstLine = notes.split(/\r?\n/).map(line => line.trim()).find(Boolean) || '';
    const title = firstLine.slice(0, 150) || '未命名会议纪要';
    const record: MeetingRecord = { id: initial?.id ?? `meeting-${stamp}-${Math.random().toString(36).slice(2)}`, title, type, date: value('date') || stamp.slice(0, 10), startTime: value('time') || undefined, durationMinutes: Number(value('duration')) || undefined, attendees: [...new Set(value('people').split(/[,，、;；]/).map(v => v.trim()).filter(Boolean))], source, sourceUrl, sourceFileName, notes, taskId: value('task') || undefined, projectId: value('project') || undefined, createdAt: initial?.createdAt ?? stamp, updatedAt: stamp };
    setMeetings(prev => [record, ...prev.filter(m => m.id !== record.id)]); setQuery(''); if (filter !== 'all') setFilter(record.type); dialog.current?.close();
  }

  async function importTextFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !/\.(txt|md|vtt|srt)$/i.test(file.name)) { window.alert('请上传不超过 5 MB 的 TXT、MD、VTT 或 SRT 会议文字文件。音频文件暂不支持直接转写。'); event.target.value = ''; return; }
    const text = await file.text(); const form = event.target.form; if (!form) return;
    const notes = form.elements.namedItem('notes') as HTMLTextAreaElement | null; if (notes) notes.value = text;
    const source = form.elements.namedItem('source') as HTMLSelectElement | null; if (source) source.value = 'file';
    const name = form.elements.namedItem('sourceFileName') as HTMLInputElement | null; if (name) name.value = file.name;
    const url = form.elements.namedItem('sourceUrl') as HTMLInputElement | null; if (url) url.value = '';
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
    {editing && !readOnly && <dialog ref={dialog} onClose={() => setEditing(null)} aria-labelledby='meeting-heading' className='m-auto max-h-[90dvh] w-[94vw] max-w-2xl overflow-y-auto rounded-xl p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/50'><form onSubmit={submit} className='grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 [&>label]:min-w-0'>
      <div className='col-span-full flex items-center justify-between'><h2 id='meeting-heading' className='text-lg font-semibold'>{initial ? '编辑纪要' : '新增纪要'}</h2><button type='button' className={button} aria-label='关闭' onClick={() => dialog.current?.close()}><X size={18}/></button></div>
      <label>会议类型<select name='type' className={field} defaultValue={initial?.type ?? (filter === 'all' ? 'daily' : filter)}>{types.map(t => <option key={t} value={t}>{meetingLabels[t]}</option>)}</select></label>
      <label>会议日期<input type='date' name='date' className={field} defaultValue={initial?.date ?? today}/></label><label>开始时间<input type='time' name='time' className={field} defaultValue={initial?.startTime}/></label><label>时长（分钟）<input type='number' min={1} max={1440} name='duration' className={field} defaultValue={initial?.durationMinutes}/></label>
      <label>来源类型<select name='source' className={field} defaultValue={initial?.source ?? 'manual'}>{Object.entries(sourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className='col-span-full'>听记分享链接<input type='url' name='sourceUrl' className={field} placeholder='可选：IMA 或钉钉听记 HTTPS 链接' defaultValue={initial?.sourceUrl}/><span className='text-xs text-slate-600'>仅保存并绑定链接；系统不会自动读取第三方内容。</span></label>
      <label className='col-span-full flex flex-col gap-1'>导入听记文字文件<input type='file' name='transcriptFile' accept='.txt,.md,.vtt,.srt,text/plain,text/markdown,text/vtt,application/x-subrip' onChange={importTextFile} className={field}/><span className='text-xs text-slate-600'>支持 TXT、MD、VTT、SRT，最大 5 MB；暂不直接转写音频。</span><input type='hidden' name='sourceFileName' defaultValue={initial?.sourceFileName}/></label>
      <label className='col-span-full'>参会人<input name='people' className={field} placeholder='可选，使用顿号分隔' defaultValue={initial?.attendees.join('、')}/></label><label>关联项目（可选）<select name='project' className={field} defaultValue={initial?.projectId ?? ''}><option value=''>不关联项目</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>关联任务（可选）<select name='task' className={field} defaultValue={initial?.taskId ?? ''}><option value=''>不关联任务</option>{tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label><label className='col-span-full'>会议纪要正文<textarea required name='notes' rows={9} className={field} defaultValue={initial?.notes} placeholder='粘贴或校对会议纪要、听记转写文本…'/></label>
      <div className='col-span-full flex justify-end gap-3'><button type='button' className={button} onClick={() => dialog.current?.close()}>取消</button><button className={primary}>保存纪要</button></div></form></dialog>}
  </section>;
}
