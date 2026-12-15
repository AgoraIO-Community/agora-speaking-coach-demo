import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { LocalHistory } from '../history';
import { assertLearnerId, serialize, type ProgressStore } from './types';

/**
 * One JSON file per learner under `directory`. Writes go to a temporary file
 * and are renamed into place, so a crash never leaves half a file. The id is
 * validated as URL-safe characters only, so it can never escape the directory.
 * Not for serverless hosts, where local files do not persist.
 */
export function createFileStore(directory: string): ProgressStore {
  const root = path.resolve(directory);
  const fileFor = (id: string) => {
    assertLearnerId(id);
    const file = path.join(root, `${id}.json`);
    if (path.dirname(file) !== root) throw new Error('Invalid learner id');
    return file;
  };
  return {
    kind: 'file',
    async get(id) {
      try {
        return JSON.parse(await fs.readFile(fileFor(id), 'utf8')) as LocalHistory;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async put(id, history: LocalHistory) {
      const file = fileFor(id);
      const raw = serialize(history);
      await fs.mkdir(root, { recursive: true });
      const temporary = path.join(root, `.${id}.${process.pid}.${randomUUID()}.tmp`);
      try {
        await fs.writeFile(temporary, raw, { encoding: 'utf8', mode: 0o600 });
        await fs.rename(temporary, file);
      } catch (error) {
        await fs.rm(temporary, { force: true });
        throw error;
      }
    },
    async delete(id) {
      await fs.rm(fileFor(id), { force: true });
    },
  };
}
