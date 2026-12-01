import { ComponentType } from 'react';
import { GraduationCap, ListChecks } from 'lucide-react';

const SECTIONS: Record<'practice' | 'exams', { title: string; icon: ComponentType<{ className?: string }>; points: string[] }> = {
  practice: {
    title: 'Practice questions',
    icon: ListChecks,
    points: [
      'Turn any page of notes into practice questions.',
      'Test yourself and see which topics need more work.',
      'Come back to the questions you got wrong.',
    ],
  },
  exams: {
    title: 'Exams',
    icon: GraduationCap,
    points: [
      'Keep a list of upcoming exams and what each one covers.',
      'Sit timed practice papers built from your notes.',
      'Plan your revision around exam dates.',
    ],
  },
};

/** Main-area page for sections that are planned but not built yet. */
export function SectionPlaceholder({ section }: { section: 'practice' | 'exams' }) {
  const { title, icon: Icon, points } = SECTIONS[section];
  return (
    <div className="h-full overflow-y-auto custom-scrollbar bg-background">
      <div className="max-w-3xl mx-auto px-6 md:px-12 pt-20 pb-16">
        <div className="w-11 h-11 rounded-lg bg-[hsl(var(--notion-hover))] flex items-center justify-center">
          <Icon className="w-6 h-6 text-[hsl(var(--notion-icon))]" />
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Coming soon. Here's what it will do:</p>
        <ul className="mt-6 space-y-2.5">
          {points.map(point => (
            <li key={point} className="flex gap-3 text-[15px] leading-relaxed text-foreground">
              <span className="mt-[9px] w-1.5 h-1.5 rounded-full bg-foreground/40 flex-shrink-0" />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
