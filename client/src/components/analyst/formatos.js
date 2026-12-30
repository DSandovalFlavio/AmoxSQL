import { LuCode, LuFileText, LuNotebookPen, LuPresentation } from 'react-icons/lu';

/** Los formatos en los que se lleva una sesión, en el orden del diálogo. */
export const FORMATOS = [
    { id: 'notebook', nombre: 'Notebook', accion: 'Save as notebook', Icono: LuNotebookPen, ext: '.sqlnb', dice: 'A cell for each answer, ready to run again' },
    { id: 'sql', nombre: 'SQL', accion: 'Save as SQL', Icono: LuCode, ext: '.sql', dice: 'Analyst opens it again as steps' },
    { id: 'deck', nombre: 'Report Flow', accion: 'Send to Report Flow', Icono: LuPresentation, ext: '.amoxdeck', dice: 'A cover and a slide for each answer' },
    { id: 'word', nombre: 'Word', accion: 'Save as Word', Icono: LuFileText, ext: '.docx', dice: 'Charts and tables, with how each was calculated' },
];
