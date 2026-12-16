import { useEffect } from 'react';
import { clearStudentState } from '../../app/studentState';
import { useAddressPanel } from '../../hooks/useAddressPanel';
import { readLegacyStudentData } from '../../lessons/legacyData';

/** What only a student copy has: "Clear saved state", and panels that can be linked to. */
type Props = { lessonKey: string; title: string; open: (id: string) => void };

export default function StudentControls({ lessonKey, title, open }: Props) {
  useAddressPanel(open);
  useEffect(() => {
    if (readLegacyStudentData(window.localStorage, lessonKey, title)) window.location.reload();
  }, [lessonKey, title]);
  return (
    <button data-tip="clear-state" type="button" className="nav-item" onClick={() => clearStudentState(lessonKey)}>
      Clear saved state
    </button>
  );
}
