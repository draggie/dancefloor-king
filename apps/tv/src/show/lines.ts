import type { PlayerId, RoomView } from '@krol/protocol';
import { listText } from '@krol/ui';
import type { HostMood } from '@krol/ui';
import { rightOnes } from './cues.ts';
import { stepOf } from './scene.ts';

export interface Line {
  text: string;
  mood: HostMood;
}

const LINES = {
  opening: ['Witajcie w moim klubie! Oto gwiazdy dzisiejszej nocy.', 'Światła, muzyka i… jesteście! Poznajmy naszych tancerzy.'],
  vote: ['Czym rozgrzejemy parkiet?', 'Wy wybieracie, ja błyszczę. W co gramy?', 'Kto pierwszy, ten lepszy. Głosujcie!'],
  allRight: ['Wszyscy! Parkiet się trzęsie!', 'Komplet! Aż mi się lusterka zaświeciły.', 'Cała sala wie. Pięknie!'],
  nobody: ['Nikt? Udam, że tego nie widzę.', 'Cisza na parkiecie. Dosłownie.', 'Oj. DJ aż zdjął słuchawki.', 'To była trudna płyta.'],
  one: ['Tylko {imiona}! Reszta patrzy i zazdrości.', '{imiona} w świetle reflektora!', 'Solówka! Brawo, {imiona}!'],
  some: ['Brawo: {imiona}!', 'Punkty lecą do: {imiona}.', '{imiona}: tak się to robi!'],
  suspense: ['Uwaga…', 'I co teraz?', 'Kto ma rację?', 'Werble!'],
  lights: ['Łapcie swoje światła! Obcych nie ruszać!', 'Szybciej, szybciej, szybciej!'],
  tiles: ['Czas zająć parkiet!', 'Kto wygrywa, ten tańczy szerzej.', 'Płytki, płyteczki. Do kogo powędrują?'],
  tilesNobody: ['Bez dobrych odpowiedzi nie ma płytek. Parkiet czeka!'],
  duelTie: ['Remis! Nikt nie oddaje ani kawałka parkietu.'],
  finaleIntro: ['Ostatnia piosenka tej nocy! Kto pierwszy stanie przy konsoli, ten rządzi parkietem.'],
};
type Topic = keyof typeof LINES;

/** The same moment always gets the same line, so that a redraw does not change what she said. */
function pick(topic: Topic, seed: number, names: string[] = []): string {
  const lines = LINES[topic];
  return lines[seed % lines.length]!.replace('{imiona}', listText(names));
}

/** What Pani Kula says about the current moment, apart from questions, which she reads out from the task itself. */
export function lineFor(room: RoomView): Line | null {
  const { match, code } = room;
  if (!match) return null;
  const { stage, set } = match;
  const name = (id: PlayerId | null) => room.players.find((p) => p.id === id)?.nickname ?? '';
  const { stage: step, round = 0 } = stepOf(stage);
  const seed = code.charCodeAt(0) + code.charCodeAt(1) + set * 3 + round * 5;

  switch (stage.type) {
    case 'opening':
      return { text: pick('opening', seed), mood: 'party' };
    case 'vote':
      return { text: pick('vote', seed), mood: 'point' };
    case 'intro':
      return { text: stage.howTo, mood: 'point' };
    case 'tiles':
      return stage.moves.length > 0 ? { text: pick('tiles', seed), mood: 'party' } : { text: pick('tilesNobody', seed), mood: 'tense' };
    case 'duelPick':
      return { text: `${name(stage.challengerId)} rzuca wyzwanie! Komu i w czym?`, mood: 'wow' };
    case 'duelIntro':
      return { text: room.players.length > 2 ? 'Typujcie na telefonach, kto wygra. Celny typ daje energię!' : 'Kto przeciągnie takt na swoją stronę?', mood: 'point' };
    case 'duelResult':
      if (!stage.winnerId) return { text: pick('duelTie', seed), mood: 'wow' };
      return {
        text: `Pojedynek wygrywa ${name(stage.winnerId)}!${Object.values(stage.predictions).includes(stage.winnerId) ? ' Celne typy zamieniam w energię.' : ''}`,
        mood: 'party',
      };
    case 'finaleIntro':
      return { text: pick('finaleIntro', seed), mood: 'wow' };
    case 'final':
      return null;
    default: {
      if (step === 'play') return { text: pick('lights', set), mood: 'party' };
      if (step === 'summary') return { text: 'Stop! Światła gasną.', mood: 'wow' };
      if (step === 'listen') return { text: 'Ciii… Słuchajcie telefonów.', mood: 'calm' };
      if (step === 'repeat') return { text: 'Teraz Wy! Powtórzcie to.', mood: 'point' };
      if (step === 'suspense') return { text: pick('suspense', seed), mood: 'tense' };
      const right = rightOnes(stage);
      if (!right) return null;
      const present = stage.type === 'duel' ? [stage.challengerId, stage.opponentId] : room.players.map((p) => p.id);
      const good = right.filter((id) => present.includes(id));
      if (good.length === 0) return { text: pick('nobody', seed), mood: 'tense' };
      if (good.length === present.length) return { text: pick('allRight', seed), mood: 'party' };
      return { text: pick(good.length === 1 ? 'one' : 'some', seed, good.map(name)), mood: 'wow' };
    }
  }
}
