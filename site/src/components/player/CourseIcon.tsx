// Line icons for course names in the sidebar (drawn for kumori, not AWS icons).
// - Each course in course.yaml names one of these.
export const COURSE_ICONS = {
  // Stacked layers: the basics everything builds on.
  layers: ['m12 3 9 5-9 5-9-5z', 'm3 13 9 5 9-5'],
  // Shield with a tick: staying up.
  shield: ['M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z', 'm9 12 2 2 4-4'],
  // Gauge: speed and spend.
  gauge: ['M3 16a9 9 0 0 1 18 0', 'm12 16 4.5-5', 'M5 20h14'],
  // Three linked boxes: a whole system.
  blocks: ['M3 3h7v6H3z', 'M14 3h7v6h-7z', 'M8.5 15h7v6h-7z', 'M6.5 9v3h11V9', 'M12 12v3'],
} as const;

export type CourseIconName = keyof typeof COURSE_ICONS;
export const COURSE_ICON_NAMES = Object.keys(COURSE_ICONS) as [CourseIconName, ...CourseIconName[]];

export function CourseIcon({ name }: { name: CourseIconName }) {
  return (
    <svg className="cn-icon" data-icon={name} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {COURSE_ICONS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
