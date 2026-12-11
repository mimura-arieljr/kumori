import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { parse } from 'yaml';
import { parseLesson, type Lesson } from './lesson-schema';

export async function loadLessons(dir: string): Promise<Lesson[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
  const lessons: Lesson[] = [];
  for (const file of files) {
    let lesson: Lesson;
    try {
      lesson = parseLesson(parse(await readFile(join(dir, file), 'utf8')));
    } catch (e) {
      throw new Error(`${file}: ${(e as Error).message}`);
    }
    const expected = basename(file, '.yaml');
    if (lesson.slug !== expected) {
      throw new Error(`${file}: slug "${lesson.slug}" must match the file name "${expected}"`);
    }
    lessons.push(lesson);
  }
  return lessons.sort((a, b) => a.slug.localeCompare(b.slug));
}
