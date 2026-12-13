import { useState } from 'react';
import { appDocument } from '../../export/appDocument';
import { buildStudentPage } from '../../export/studentPage';
import { builtinLessons } from '../../lessons/builtin';
import { downloadFile, exportPayload, filenameStem } from '../../lessons/importExport';
import type { Lesson } from '../../lessons/types';

export function StudentExport({ lessonKey, lesson }: { lessonKey: string; lesson: Lesson }) {
  const [status, setStatus] = useState('');

  async function download() {
    setStatus('Preparing…');
    try {
      const builtIn = Object.hasOwn(builtinLessons, lessonKey);
      const page = buildStudentPage(await appDocument(), exportPayload(lesson, { key: lessonKey, builtIn }));
      downloadFile(page, 'text/html', `${filenameStem(lesson.title)}_student.html`);
      setStatus('Student copy downloaded.');
    } catch (cause) {
      setStatus((cause as Error).message);
    }
  }

  return (
    <>
      <h2>Student copy</h2>
      <p>
        One HTML file with this lesson and its quiz, exercises and notes. It opens in a browser without a connection and has no authoring
        tools.
      </p>
      <div className="tool-actions">
        <button type="button" onClick={() => void download()}>
          Download student copy
        </button>
      </div>
      <p role="status" aria-label="Student copy">
        {status}
      </p>
    </>
  );
}
