// Datas como texto YYYY-MM-DD. Nenhum horário entra na conta, então não há fuso para errar.

export const PRIMEIRO_DIA = '2027-01-01';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira',
  'quinta-feira', 'sexta-feira', 'sábado'];
const FERIADOS = {
  '01-01': 'Confraternização Universal',
  '04-21': 'Tiradentes',
  '05-01': 'Dia do Trabalho',
  '09-07': 'Independência do Brasil',
  '10-12': 'Nossa Senhora Aparecida',
  '11-02': 'Finados',
  '11-15': 'Proclamação da República',
  '11-20': 'Consciência Negra',
  '12-25': 'Natal',
};

const dois = (n) => String(n).padStart(2, '0');
const partes = (iso) => iso.split('-').map(Number);
const emUTC = (iso) => { const [a, m, d] = partes(iso); return new Date(Date.UTC(a, m - 1, d)); };
const deUTC = (dt) => dt.toISOString().slice(0, 10);

/** O dia de hoje no relógio de quem está usando. */
export function hojeLocal(agora = new Date()) {
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

export function dataExiste(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const dt = emUTC(iso);
  return !Number.isNaN(dt.getTime()) && deUTC(dt) === iso;
}

export const dataValida = (iso) => dataExiste(iso) && iso >= PRIMEIRO_DIA;

export function somarDias(iso, n) {
  const dt = emUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return deUTC(dt);
}

/** Onde o site abre: hoje, ou 1º de janeiro de 2027 enquanto ele não chega. */
export const diaDeAbertura = (hoje) => (hoje < PRIMEIRO_DIA ? PRIMEIRO_DIA : hoje);

function sextaSanta(ano) { // Páscoa pelo algoritmo de Meeus, menos dois dias
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return somarDias(`${ano}-${dois(Math.floor(n / 31))}-${dois((n % 31) + 1)}`, -2);
}

export function descrever(iso) {
  const [ano, mes, dia] = partes(iso);
  const semana = emUTC(iso).getUTCDay();
  const feriado = FERIADOS[iso.slice(5)] ?? (sextaSanta(ano) === iso ? 'Sexta-feira Santa' : '');
  const decorridos = Math.round((emUTC(iso) - Date.UTC(ano, 0, 1)) / 864e5) + 1;
  const total = Math.round((Date.UTC(ano + 1, 0, 1) - Date.UTC(ano, 0, 1)) / 864e5);
  return {
    ano, dia, feriado, decorridos, faltam: total - decorridos,
    mes: MESES[mes - 1], semana: SEMANA[semana],
    vermelho: semana === 0 || feriado !== '',
    curta: `${dia === 1 ? '1º' : dia} de ${MESES[mes - 1]}`,
  };
}
