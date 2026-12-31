/**
 * Help › Analyst (F7): qué se puede hacer sin escribir SQL, en el orden en que se hace. Sólo texto:
 * la vista se aprende usándola, y esto es para volver a mirar algo.
 */
import { LuFileSpreadsheet, LuListChecks, LuPlay, LuSearch, LuShare2, LuSparkles } from 'react-icons/lu';

const PARTES = [
    { Icono: LuFileSpreadsheet, titulo: 'Open a file', texto: 'Click one in Files, or drop an Excel, CSV, Parquet or JSON file. You see its rows page by page. Your files are never changed.' },
    { Icono: LuListChecks, titulo: 'Ask with clicks', texto: 'Click a column to filter, summarize or sort it, or a cell to keep or remove its value. Each click is a step, written in plain words on the left, with the rows it leaves. Click a step to change it or to see the result up to there.' },
    { Icono: LuSparkles, titulo: 'Ask in your own words', texto: 'The AI answers with the same steps. You see a preview and compare it with what you had, and nothing changes until you press Apply. The line under the box always says what is sent, and to whom.' },
    { Icono: LuSearch, titulo: 'Look into something bigger', texto: 'For a “why”, Deep Dive proposes a plan in several parts. It runs only when you start it, and each part becomes one more answer. It explains the numbers only if you let it see them.' },
    { Icono: LuShare2, titulo: 'Take it with you', texto: 'See any answer as a chart, and export the session as a notebook, SQL, a Report Flow presentation or a Word document.' },
    { Icono: LuPlay, titulo: 'Run a report', texto: 'If your team prepared a report in Studio, it is under Reports: fill in the form, run it, and look at the file it leaves.' },
];

export default function GuiaAnalyst() {
    return (
        <div className="stg-section">
            <p className="stg-row-desc stg-row-desc--mb14">Analyst is for looking into your files without writing SQL. Studio, one click away in the title bar, is the same project with every tool. Everything is saved as you go.</p>
            <ol className="ayuda-pasos">
                {PARTES.map(({ Icono, titulo, texto }) => <li key={titulo}><Icono size={16} /><b>{titulo}</b><p>{texto}</p></li>)}
            </ol>
            <hr className="stg-divider" />
            <h3 className="stg-section-title">Good to know</h3>
            <ul className="ayuda-notas">
                <li>Ctrl+Z undoes any step, one you made or one the AI proposed.</li>
                <li>One question, one answer. Use “Continue in a new answer” to keep the one you have and go on from its result.</li>
                <li>When you combine two files, the step says how many rows had no match and if any was repeated. Look there first if a total seems wrong.</li>
                <li>Check what the AI proposes: the steps are there to be read.</li>
            </ul>
        </div>
    );
}
