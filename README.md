# Król Parkietu

Imprezowa gra na telewizor LG. Telewizor pokazuje parkiet, telefony są kontrolerami. Gra 2–8 osób.

Działa lobby: pokój z kodem QR, wybór pseudonimu, postaci i koloru, powrót po zerwanym połączeniu. Wyzwania, pojedynki i finał są w następnych etapach.

## Uruchomienie

Potrzebny jest [Node.js](https://nodejs.org) 22.12 lub nowszy. W Terminalu, w folderze gry:

```
node uruchom.mjs
```

Za pierwszym razem pobiorą się biblioteki. Potem Terminal pokaże adresy dla telewizora i telefonów. Jeśli macOS zapyta, czy zezwolić na połączenia przychodzące, wybierz „Zezwól”. Komputer, telewizor i telefony muszą być w tej samej sieci Wi-Fi.

- **Telewizor:** otwórz adres kończący się na `/tv` w przeglądarce telewizora albo na komputerze.
- **Telefony:** zeskanuj kod z ekranu.
- **Test telewizora:** adres kończący się na `/test`. Wyniki trafiają do folderu `wyniki`.

Kilku graczy na jednym komputerze: otwórz adres dla telefonów w osobnych kartach, dopisując `?gracz=2`, `?gracz=3` i tak dalej.

W sieci domowej strona działa przez HTTP, więc przeglądarka nie pozwala jej powstrzymać blokowania ekranu telefonu. Zablokowany telefon wraca do gry sam po odblokowaniu.

## Aplikacja na telewizorze

Przeglądarka telewizora wystarcza do gry. Aplikacja działa na pełnym ekranie i prosi o dłuższy czas do wygaszacza (do 30 minut).

1. Na telewizorze zainstaluj z LG Apps aplikację Developer Mode, zaloguj się kontem [LG Developer](https://webostv.developer.lge.com) i włącz „Dev Mode Status”. Telewizor uruchomi się ponownie.
2. W tej aplikacji włącz „Key Server”.
3. Na komputerze, wpisując adres IP telewizora i swojego komputera:

```
npm install -g @webos-tools/cli
ares-setup-device            # add, nazwa: tv, IP telewizora, port 9922, użytkownik prisoner
ares-novacom --device tv --getkey
node apps/tv/webos/package.mjs http://ADRES-KOMPUTERA:3000
ares-install --device tv apps/tv/dist-webos/pl.krolparkietu.tv_0.1.0_all.ipk
ares-launch --device tv pl.krolparkietu.tv
```

Aplikacja tylko otwiera grę z serwera, więc nowe wersje gry nie wymagają ponownej instalacji. Trzeba ją zbudować od nowa, gdy zmieni się adres komputera. Dopisek `--test` tworzy aplikację, która otwiera test telewizora.

## Praca nad kodem

Monorepo Nx i Yarn 4. Yarn jest w repozytorium: `node .yarn/releases/yarn-4.19.0.cjs`, a z włączonym Corepackiem po prostu `yarn`.

| Polecenie | Co robi |
| --- | --- |
| `yarn dev` | serwer (3000), ekran TV (5173/tv/) i telefon (5174) z odświeżaniem po zmianach |
| `yarn typecheck`, `yarn test` | typy i testy |
| `yarn build && yarn e2e` | cały przebieg w Chrome: TV i dziewięć telefonów |

| Folder | Zawartość |
| --- | --- |
| `apps/server` | jedyne źródło prawdy o grze: pokoje, sesje, połączenia |
| `apps/tv` | ekran telewizora, strona testowa, paczka webOS |
| `apps/controller` | strona na telefon |
| `libs/protocol` | wiadomości między ekranami a serwerem i ich walidacja |
| `libs/game-engine` | zasady gry jako czyste funkcje |
| `libs/ui` | postacie, kolory, czcionki |

**Nowe wyzwanie** to moduł zgodny z `ChallengeModule` w `libs/game-engine/src/challenge.ts` oraz jego ekrany w `apps/tv` i `apps/controller`. Na końcu oddaje kolejność graczy i nic więcej, więc parkiet, pojedynki i finał nie znają jego wnętrza.

**Sesja gracza** opiera się na tajnym tokenie, który telefon tworzy i zapisuje u siebie. Ten sam token w tym samym pokoju to zawsze ten sam gracz, dlatego powtórzone dołączenie niczego nie psuje, a po przerwie gracz wraca na swoje miejsce. W lobby miejsce czeka 2 minuty, w trakcie meczu do końca. Pokoje są w pamięci serwera, więc jego restart je kasuje.

**Przed publicznym hostingiem** trzeba ustawić `PUBLIC_URL` i dodać limit prób zgadywania kodów pokoi.

Ekran TV jest budowany dla Chromium 108, najstarszego silnika, z jakim sprzedawano tę serię telewizorów.
