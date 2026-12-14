import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { FdeProject, FdeTask, MeetingRecord, MeetingType } from '../types/fde';
import { meetingLabels } from '../types/meetings';

interface Props {
  meetings: MeetingRecord[]; projects: FdeProject[]; tasks: FdeTask[];
  setMeetings: Dispatch<SetStateAction<MeetingRecord[]>>; readOnly: boolean;
}
const field = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm';
const button = 'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-slate-100';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer';
const types = Object.keys(meetingLabels) as MeetingType[];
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
    (filter === 'all' || m.type === filter) && [m.title, m.notes, ...m.attendees,
      projectNames.get(m.projectId || ''), taskNames.get(m.taskId || '')]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => sortKey(b).localeCompare(sortKey(a))), [meetings, filter, query, projectNames, taskNames]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    const stamp = new Date().toISOString();
    const record: MeetingRecord = {
      id: initial?.id ?? `meeting-${stamp}-${Math.random().toString(36).slice(2)}`,
      title: value('title'), type: value('type') as MeetingType, date: value('date'),
      startTime: value('time') || undefined, durationMinutes: Number(value('duration')) || undefined,
      attendees: [...new Set(value('people').split(/[,，、;；]/).map(v => v.trim()).filter(Boolean))],
      notes: value('notes'), taskId: value('task') || undefined, projectId: value('project') || undefined,
      createdAt: initial?.createdAt ?? stamp, updatedAt: stamp,
    };
    setMeetings(prev => [record, ...prev.filter(m => m.id !== record.id)]);
    setQuery('');
    if (filter !== 'all') setFilter(record.type);
    dialog.current?.close();
  }

  return <section className='min-w-0 rounded-xl border border-slate-200 bg-white text-slate-900'>
    <header className='flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5'>
      <h2 className='flex items-center gap-2 text-lg font-semibold'><CalendarDays className='size-5 text-blue-700'/>会议记录</h2>
      {readOnly ? <span>只读</span> : <button className={primary} onClick={() => setEditing('new')}><Plus size={16}/>新增会议</button>}
    </header>
    <div className='flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pb-4'>
      <div className='flex flex-wrap gap-1' role='group' aria-label='会议类型筛选'>
        {(['all', ...types] as const).map(t => <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)}
          className={`${button} aria-pressed:bg-blue-50 aria-pressed:text-blue-800`}>{t === 'all' ? '全部' : meetingLabels[t]}</button>)}
      </div>
      <input className={`${field} sm:max-w-xs`} type='search' aria-label='搜索会议' placeholder='搜索标题、纪要、参会人、项目或任务' value={query} onChange={e => setQuery(e.target.value)}/>
    </div>
    {!shown.length && <p role='status' className='p-10 text-center text-sm text-slate-600'>
      {meetings.length ? '没有匹配的会议，请更换筛选条件。' : readOnly ? '暂无会议记录。' : '还没有会议记录。点击「新增会议」，不关联项目或任务也能记录。'}
    </p>}
    {shown.map(m => <article key={m.id} className='grid gap-3 border-b border-slate-100 p-5 last:border-0 md:grid-cols-[7rem_1fr_auto]'>
      <div className='text-sm tabular-nums text-slate-600'><time>{m.date} {m.startTime}</time>
        {m.durationMinutes && <span className='block'>{m.durationMinutes} 分钟</span>}</div>
      <div className='min-w-0 space-y-2 [overflow-wrap:anywhere]'>
        <h3 className='font-semibold'><span className='mr-2 inline-block rounded bg-blue-50 px-2 py-1 text-xs text-blue-800'>{meetingLabels[m.type]}</span>{m.title}</h3>
        {m.attendees.length > 0 && <p className='text-sm text-slate-600'>参会人：{m.attendees.join('、')}</p>}
        {m.notes && <p className='max-w-prose whitespace-pre-wrap text-sm leading-6'>{m.notes}</p>}
        <div className='flex flex-wrap gap-3 text-sm text-slate-600'>
          {m.projectId && <span>项目：{projectNames.get(m.projectId) ?? '已移除'}</span>}
          {m.taskId && <span>任务：{taskNames.get(m.taskId) ?? '已移除'}</span>}
        </div>
      </div>
      {!readOnly && <div className='flex items-start gap-2'>
        <button className={button} aria-label={`编辑会议 ${m.title}`} onClick={() => setEditing(m)}><Pencil size={16}/>编辑</button>
        <button className={`${button} text-red-700`} aria-label={`删除会议 ${m.title}`} onClick={() => {
          if (window.confirm(`删除会议「${m.title}」？关联的项目和任务不会被删除。`)) setMeetings(prev => prev.filter(item => item.id !== m.id));
        }}><Trash2 size={16}/></button>
      </div>}
    </article>)}
    {editing && !readOnly && <dialog ref={dialog} onClose={() => setEditing(null)} aria-labelledby='meeting-heading'
      className='m-auto max-h-[90dvh] w-[94vw] max-w-xl overflow-y-auto rounded-xl p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/50'>
      <form onSubmit={submit} className='grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 [&>label]:min-w-0'>
        <div className='col-span-full flex items-center justify-between'>
          <h2 id='meeting-heading' className='text-lg font-semibold'>{initial ? '编辑会议' : '新增会议'}</h2>
          <button type='button' className={button} aria-label='关闭' onClick={() => dialog.current?.close()}><X size={18}/></button>
        </div>
        <label className='col-span-full'>会议标题<input autoFocus required pattern='.*[^ ].*' onInput={e => e.currentTarget.setCustomValidity(e.currentTarget.value.trim() ? '' : '请填写会议标题')} name='title' maxLength={150} className={field} defaultValue={initial?.title}/></label>
        <label>会议类型<select className={field} name='type' defaultValue={initial?.type ?? (filter === 'all' ? 'daily' : filter)}>
          {types.map(t => <option key={t} value={t}>{meetingLabels[t]}</option>)}</select></label>
        <label>会议日期<input required type='date' name='date' max='9999-12-31' className={field} defaultValue={initial?.date ?? today}/></label>
        <label>开始时间<input type='time' name='time' className={field} defaultValue={initial?.startTime}/></label>
        <label>时长（分钟）<input type='number' min={1} max={1440} name='duration' className={field} defaultValue={initial?.durationMinutes}/></label>
        <label className='col-span-full'>参会人<input name='people' className={field} placeholder='多人用顿号分隔' defaultValue={initial?.attendees.join('、')}/></label>
        <label>关联项目<select name='project' className={field} defaultValue={initial?.projectId}>
          <option value=''>不关联项目</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <label>关联任务<select name='task' className={field} defaultValue={initial?.taskId}>
          <option value=''>不关联任务</option>
          {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select></label>
        <label className='col-span-full'>会议纪要<textarea name='notes' rows={5} className={field} defaultValue={initial?.notes} placeholder='记录讨论要点、决议和后续行动…'/></label>
        <div className='col-span-full flex justify-end gap-3'>
          <button type='button' className={button} onClick={() => dialog.current?.close()}>取消</button>
          <button className={primary}>保存会议</button>
        </div>
      </form>
    </dialog>}
  </section>;
}
