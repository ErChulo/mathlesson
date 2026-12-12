import { builtinFigures } from '../../lessons/builtin/figures';
import { PlotlyBlock } from '../renderers/PlotlyBlock';

type FigureBlockProps = {
  figuresKey: string;
  figure: 'plots' | 'tables';
  name: string;
  lessonId: string;
  sectionId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
};

/** A chart or table of a built-in lesson. prepareSection only asks for names that exist. */
export default function FigureBlock({ figuresKey, figure, name, ...context }: FigureBlockProps) {
  if (figure === 'plots') return <PlotlyBlock source={builtinFigures[figuresKey].plots![name]} {...context} />;
  const table = builtinFigures[figuresKey].tables![name];
  return (
    <div className="table-scroll">
      <table>
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <td key={table.columns[i]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
