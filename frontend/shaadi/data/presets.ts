import type { EventDetails, Family, Side } from '../types'

export interface Preset {
  id: string
  title: string
  subtitle: string
  event: EventDetails
  families: Family[]
}

const fam = (
  id: string,
  name: string,
  side: Side,
  size: number,
  extra: Partial<Omit<Family, 'id' | 'name' | 'side' | 'size'>> = {},
): Family => ({
  id,
  name,
  side,
  size,
  elderly: 0,
  wheelchair: 0,
  vip: false,
  keepApartWith: [],
  isLate: false,
  note: '',
  ...extra,
})

const SIZES = [7, 3, 6, 5, 2, 7, 4, 6, 3, 5, 2, 6]

function generateBranches(surnames: string[], side: Side, branches: string[], offset: number): Family[] {
  const out: Family[] = []
  surnames.forEach((surname, s) => {
    branches.forEach((branch, b) => {
      const i = offset + s * branches.length + b
      out.push(
        fam(`${side}-${surname.toLowerCase()}-${b}`, `${surname} ${branch}`, side, SIZES[i % SIZES.length], {
          elderly: i % 3 === 0 ? 2 : i % 5 === 0 ? 1 : 0,
          wheelchair: i % 11 === 4 ? 1 : 0,
          vip: b === 0 && s < 3,
        }),
      )
    })
  })
  return out
}

const punjabiFamilies: Family[] = [
  ...generateBranches(
    ['Sethi', 'Arora', 'Bhatia', 'Chawla', 'Grover', 'Kohli', 'Luthra', 'Nanda', 'Oberoi', 'Puri', 'Sachdeva', 'Talwar', 'Vohra', 'Walia'],
    'bride',
    ['Parivar', 'Cousins', 'Mama-ghar'],
    0,
  ),
  ...generateBranches(
    ['Malhotra', 'Khanna', 'Dhillon', 'Gill', 'Sandhu', 'Bedi', 'Ahuja', 'Batra', 'Chopra', 'Dua', 'Mehra', 'Narang', 'Sodhi'],
    'groom',
    ['Parivar', 'Cousins'],
    28,
  ),
  fam('groom-ramesh', 'Ramesh Chacha (Kapoor)', 'groom', 4, { elderly: 1, keepApartWith: ['groom-suresh'], note: 'Property dispute since 2019' }),
  fam('groom-suresh', 'Suresh Bhatija (Kapoor)', 'groom', 4, { note: 'Do not seat near Ramesh Chacha' }),
  fam('groom-bua', 'Pinky Bua (Dhillon)', 'groom', 3, { elderly: 1, keepApartWith: ['bride-mami'] }),
  fam('bride-mami', 'Neelam Mami (Sethi)', 'bride', 3, { elderly: 1 }),
  fam('late-gupta', 'Gupta Family', 'groom', 4, { elderly: 1, isLate: true, note: 'Confirmed on WhatsApp at 9pm' }),
  fam('late-malhotra-ca', 'Malhotra Family (Toronto)', 'bride', 7, { elderly: 2, wheelchair: 1, isLate: true, note: 'Flight landed early' }),
  fam('late-bajwa', 'Bajwa Cousins (Ludhiana)', 'groom', 3, { isLate: true }),
  fam('late-khanna', 'Khanna Nani-ghar', 'bride', 5, { elderly: 3, isLate: true, keepApartWith: ['groom-ramesh'] }),
  fam('late-sodhi-dadi', 'Sodhi Dadi-ji (Delhi)', 'groom', 4, { elderly: 1, wheelchair: 1, isLate: true, note: 'Coming by Shatabdi, needs ramp' }),
]

const gujaratiFamilies: Family[] = [
  ...generateBranches(['Shah', 'Patel', 'Mehta', 'Desai', 'Parikh', 'Joshi', 'Trivedi'], 'bride', ['Parivar', 'Mosal'], 3),
  ...generateBranches(['Modi', 'Vyas', 'Dave', 'Pandya', 'Thakkar', 'Soni'], 'groom', ['Parivar', 'Mosal'], 6),
  fam('bride-kaka', 'Jayesh Kaka (Shah)', 'bride', 4, { elderly: 2, keepApartWith: ['groom-fua'] }),
  fam('groom-fua', 'Harish Fua (Modi)', 'groom', 3, { elderly: 1 }),
  fam('late-desai-surat', 'Desai Family (Surat)', 'bride', 2, { elderly: 2, isLate: true }),
]

export const PRESETS: Preset[] = [
  {
    id: 'punjabi-baraat',
    title: 'Big Punjabi Baraat + Late Outstation Guests',
    subtitle: `${punjabiFamilies.filter((f) => !f.isLate).reduce((s, f) => s + f.size, 0)} guests, 2 family feuds, 5 late RSVPs incl. a Toronto flight`,
    event: {
      plannerName: 'Simran',
      coupleNames: 'Aanya & Kabir',
      functionName: 'Reception',
      date: '2027-01-15',
      venue: 'Haveli Banquets, Amritsar',
    },
    families: punjabiFamilies,
  },
  {
    id: 'gujarati-sangeet',
    title: 'Gujarati Sangeet Night',
    subtitle: `${gujaratiFamilies.filter((f) => !f.isLate).reduce((s, f) => s + f.size, 0)} guests, elder-heavy, one late family from Surat`,
    event: {
      plannerName: 'Hetal',
      coupleNames: 'Riya & Parth',
      functionName: 'Sangeet',
      date: '2026-12-28',
      venue: 'Lakeside Lawns, Ahmedabad',
    },
    families: gujaratiFamilies,
  },
  {
    id: 'blank',
    title: 'Start a blank shaadi',
    subtitle: 'Empty guest list: add families by hand or paste a CSV',
    event: { plannerName: '', coupleNames: '', functionName: 'Reception', date: '', venue: '' },
    families: [],
  },
]
