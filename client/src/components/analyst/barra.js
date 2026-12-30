import {
    LuArrowUpDown, LuCalculator, LuCode, LuCombine, LuCopyMinus, LuEyeOff, LuFilter, LuGitCompare, LuHash, LuListOrdered, LuPencil, LuPercent, LuSigma, LuTable2, LuTrendingUp, LuTrophy,
} from 'react-icons/lu';
import { nuevoPaso, PASOS } from './clics';

// Los pasos en la barra de la respuesta y en «Add a step»: su icono, su nombre y su orden.

export const ICONO_DE_PASO = {
    filter: LuFilter, group_aggregate: LuSigma, sort: LuArrowUpDown, calculate: LuCalculator, lookup: LuCombine, first_rows: LuListOrdered, drop_columns: LuEyeOff,
    rename_columns: LuPencil, convert: LuHash, deduplicate: LuCopyMinus, pivot: LuTable2, compare_periods: LuGitCompare, share_of_total: LuPercent, top_per_group: LuTrophy, change_from_previous: LuTrendingUp, sql: LuCode,
};
export const EN_LA_BARRA = ['filter', 'group_aggregate', 'sort', 'calculate', 'lookup'];
const EN_MAS = ['first_rows', 'drop_columns', 'rename_columns', 'convert', 'deduplicate', '-', 'share_of_total', 'top_per_group', 'change_from_previous', '-', 'pivot', 'compare_periods', '-', 'sql'];
const EN_PALABRAS = { lookup: 'Combine with another file', first_rows: 'Keep the first rows', drop_columns: 'Hide columns', rename_columns: 'Rename a column', convert: 'Change the type of a column', pivot: 'One column for each value', top_per_group: 'Keep the top of each group', sql: 'Write a step in SQL' };

/** Los pasos que se pueden añadir, como elementos de un menú. `todos`: también los de la barra. */
export function pasosQueHay(cols, todos) {
    return (todos ? [...EN_LA_BARRA, '-', ...EN_MAS] : EN_MAS).map(t => (t === '-' ? t : { Icono: ICONO_DE_PASO[t], texto: `${EN_PALABRAS[t] || PASOS[t]}${t === 'sql' || t === 'lookup' ? '…' : ''}`, paso: nuevoPaso(t, cols) }));
}
