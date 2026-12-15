import { clearStudentState } from '../../app/studentState';
import { useAddressPanel } from '../../hooks/useAddressPanel';

/** What only a student copy has: "Clear saved state", and panels that can be linked to. */
export default function StudentControls({ lessonKey, open }: { lessonKey: string; open: (id: string) => void }) {
  useAddressPanel(open);
  return (
    <button data-tip="clear-state" type="button" className="nav-item" onClick={() => clearStudentState(lessonKey)}>
      Clear saved state
    </button>
  );
}
