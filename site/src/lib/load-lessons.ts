import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { parse } from 'yaml';
import { parseLesson, type Lesson } from './lesson-schema';
import { loadSources, unusedSourceIssues } from './sources';

export async function loadLessons(dir: string, sourcesFile: string): Promise<Lesson[]> {
  const sources = await loadSources(sourcesFile);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
  const lessons: Lesson[] = [];
  for (const file of files) {
    let lesson: Lesson;
    try {
      lesson = parseLesson(parse(await readFile(join(dir, file), 'utf8')), sources);
    } catch (e) {
      throw new Error(`${file}: ${(e as Error).message}`);
    }
    const expected = basename(file, '.yaml');
    if (lesson.slug !== expected) {
      throw new Error(`${file}: slug "${lesson.slug}" must match the file name "${expected}"`);
    }
    lessons.push(lesson);
  }
  const unused = unusedSourceIssues(sources, lessons);
  if (unused.length) throw new Error(`${basename(sourcesFile)}:\n- ${unused.join('\n- ')}`);
  return lessons.sort((a, b) => a.slug.localeCompare(b.slug));
}
