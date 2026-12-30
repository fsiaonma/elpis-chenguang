import { retailCopy } from './retail'
import { tr, english } from '../../app/pages/locale'

const samples: Record<string, string[][]> = {
  tulips: [
    [
      'A garden at breakfast',
      'Make a little room for tulips at the breakfast table. A few stems in a glass bottle are the first thing you see when you look up from your bowl.',
    ],
    [
      'A little spring',
      'Bringing tulips to dinner tonight. We’ll trim the stems at the kitchen sink and catch up while we look for a vase.',
    ],
    [
      'Just a few stems',
      'Try splitting a bunch of tulips between little glass bottles. One by the bed, one by the window, one on the table.',
    ],
  ],
  croissant: [
    [
      'A coffee companion',
      'I always pick up the last few flakes of croissant from the plate with my fingertip. Then comes the last sip of coffee.',
    ],
    [
      'Breakfast for two',
      'Two croissants in a paper bag and a knock at the door. That’s my favorite way to surprise a friend on a slow morning.',
    ],
    [
      'Save the flaky ends',
      'I eat the crisp ends first and save the soft middle for a dip in my coffee. How do you eat yours?',
    ],
  ],
  handbag: [
    [
      'An everyday detail',
      'White shirt, jeans, and a different handbag on my way out. A glance in the mirror and my usual outfit looks dressed up.',
    ],
    [
      'Picked for you',
      'When I buy a handbag for a friend, I picture what she carries every day. Keys, glasses, and always a book.',
    ],
    [
      'On the go',
      'The best test for a handbag? Try it with the jacket you wear most. I can show you how it looks on the shoulder.',
    ],
  ],
}
export function sampleCopy(name: string, tone: number, angle: number) {
  if (!english.value) return retailCopy(name, tone, angle)
  const product = tr(name)
  const [lead, text] = samples[product.toLowerCase()]?.[angle] ?? [
    ['Small details', 'For someone special', 'A closer look'][angle],
    [
      'A little closer to the details of ' + product + '. What caught your eye first?',
      'I spotted ' +
        product +
        ' and immediately thought of someone I know. Funny how the smallest things can do that.',
      'Here’s a closer look at ' + product + '. What would you like to see from another angle?',
    ][angle],
  ]
  const prefix = tone === 1 && angle !== 1 ? 'A gift idea for a friend. ' : ''
  return { lead, body: prefix + text + (tone === 2 ? '\nMessage me for details.' : '') }
}
export async function sampleMatch(file: File, names: string[]) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return names[__DEMO_IMAGES__[hex]] || ''
}
