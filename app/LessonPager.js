export default function LessonPager({index, count, label, onChange, disabled=false}) {
  return <div className="lesson-pager">
    <button type="button" disabled={disabled || index <= 0} onClick={()=>onChange(index-1)}>‹ 이전</button>
    <strong aria-live="polite">{index+1} / {count} {label}</strong>
    <button type="button" disabled={disabled || index >= count-1} onClick={()=>onChange(index+1)}>다음 ›</button>
  </div>;
}
