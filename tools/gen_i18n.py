#!/usr/bin/env python3
"""Generates web/i18n/en.json and sv.json from one table (keeps the keys in step).

Run: python3 tools/gen_i18n.py
"""
import json, os

T = {}
def k(key, en, sv): T[key] = (en, sv)

# app / title
k('app.title', 'Hnefa! – the Viking board game', 'Hnefa! – vikingarnas brädspel')
k('title.tagline', 'The king’s table of the Vikings', 'Vikingarnas kungsbräde')
k('title.pressStart', 'Begin the saga', 'Börja sagan')
k('title.skipIntro', 'Skip the story', 'Hoppa över berättelsen')
k('title.footer', 'Hnefatafl in eight rule sets · 40 levels · 2D & 3D', 'Hnefatafl i åtta regelvarianter · 40 nivåer · 2D och 3D')
k('lang.en', 'English', 'Engelska')
k('lang.sv', 'Svenska', 'Svenska')

# menu
k('menu.continue', 'Continue the saga', 'Fortsätt sagan')
k('menu.continueSub', 'Level {level} · shields: {lives}', 'Nivå {level} · sköldar: {lives}')
k('menu.campaign', 'Campaign', 'Kampanj')
k('menu.campaignSub', '40 levels from the village to Valhalla', '40 nivåer från byn till Valhall')
k('menu.quick', 'Quick game', 'Snabbspel')
k('menu.quickSub', 'Any rule set, any side, against the computer', 'Valfria regler och sida, mot datorn')
k('menu.duel', 'Two players', 'Två spelare')
k('menu.duelSub', 'Hot-seat on one screen', 'Turas om vid samma skärm')
k('menu.demo', 'Demo', 'Demo')
k('menu.demoSub', 'Watch two champions play', 'Se två kämpar spela')
k('menu.top10', 'Top 10', 'Topp 10')
k('menu.help', 'Help', 'Hjälp')
k('menu.settings', 'Settings', 'Inställningar')
k('menu.exit', 'Exit', 'Avsluta')
k('menu.exitArcade', 'Exit to arcade', 'Tillbaka till arkaden')
k('menu.back', 'Back', 'Tillbaka')
k('common.yes', 'Yes', 'Ja')
k('common.no', 'No', 'Nej')

# campaign
k('campaign.title', 'The Saga', 'Sagan')
k('campaign.chapter', 'Chapter {n}', 'Kapitel {n}')
k('campaign.ch1', 'The Village and the Sea', 'Byn och havet')
k('campaign.ch2', 'Raids and Fire Isles', 'Plundring och eldöar')
k('campaign.ch3', 'The Sea-King’s Hall', 'Sjökungens hall')
k('campaign.ch4', 'The Road to Valhalla', 'Vägen till Valhall')
k('campaign.level', 'Level {n}', 'Nivå {n}')
k('campaign.boss', 'Boss', 'Boss')
k('campaign.megaboss', 'Megaboss', 'Megaboss')
k('campaign.run', 'Run: {score} pts · {lives} · {diff}', 'Försök: {score} p · {lives} · {diff}')
k('campaign.newRun', 'New saga', 'Ny saga')
k('campaign.newRunText', 'Choose how hard the champions fight. Your XP, stamina and strength stay with you; the score of this saga goes to the top 10 of that difficulty.', 'Välj hur hårt kämparna slåss. Din XP, uthållighet och styrka följer med dig; poängen för den här sagan hamnar på topp 10 för den svårighetsgraden.')
k('campaign.abandon', 'End this saga', 'Avsluta sagan')
k('campaign.abandonQ', 'End the saga now? Its score is entered in the top 10.', 'Avsluta sagan nu? Poängen förs in på topp 10.')
k('campaign.fight', 'To battle!', 'Till strid!')
k('campaign.watchFilm', 'Watch the film', 'Se filmen')

# difficulties
for d, en, sv, ens, svs in [
    ('super-easy', 'Super easy', 'Superlätt', 'For first voyages: the computer makes plenty of mistakes', 'För första resan: datorn gör många misstag'),
    ('easy', 'Easy', 'Lätt', 'A gentle opponent that sometimes blunders', 'En snäll motståndare som ibland tabbar sig'),
    ('normal', 'Normal', 'Normal', 'A fair fight that looks a move ahead', 'En jämn strid som tänker ett drag framåt'),
    ('hard', 'Hard', 'Svår', 'Sees traps three moves deep', 'Ser fällor tre drag framåt'),
    ('super-hard', 'Super hard', 'Supersvår', 'A seasoned jarl: deep and precise', 'En erfaren jarl: djup och exakt'),
    ('insane', 'Insane', 'Galen', 'Berserker strength. Only for legends', 'Bärsärkastyrka. Bara för legender')]:
    k('diff.' + d, en, sv); k('diff.' + d + '.sub', ens, svs)

# stats & ranks
k('stat.stamina', 'Stamina', 'Uthållighet')
k('stat.strength', 'Strength', 'Styrka')
for r, en, sv in [('thrall', 'Thrall', 'Träl'), ('karl', 'Karl', 'Karl'), ('drengr', 'Drengr', 'Dräng'), ('huscarl', 'Housecarl', 'Huskarl'),
                  ('hersir', 'Hersir', 'Härse'), ('jarl', 'Jarl', 'Jarl'), ('konung', 'King', 'Konung'), ('einherji', 'Einherji', 'Einhärje'), ('legend', 'Legend of the North', 'Nordens legend')]:
    k('rank.' + r, en, sv)

# sides, goals, escape
k('side.defenders', 'Defenders (the king)', 'Försvarare (kungen)')
k('side.attackers', 'Attackers', 'Angripare')
k('turn.defenders', 'Defenders to move', 'Försvararnas drag')
k('turn.attackers', 'Attackers to move', 'Angriparnas drag')
k('goal.defenders.corner', 'Bring your king to a corner.', 'För din kung till ett hörn.')
k('goal.defenders.edge', 'Bring your king to the edge of the board.', 'För din kung till brädets kant.')
k('goal.attackers', 'Capture the king before he escapes.', 'Fånga kungen innan han flyr.')
k('escape.corner', 'corner escape', 'flykt till hörn')
k('escape.edge', 'edge escape', 'flykt till kant')
for m, en, sv in [('day', 'Day', 'Dag'), ('dusk', 'Dusk', 'Skymning'), ('night', 'Night', 'Natt'), ('storm', 'Storm', 'Storm'), ('boss', 'Doom', 'Ödesstund'), ('ragnarok', 'Ragnarök', 'Ragnarök')]:
    k('mood.' + m, en, sv)

# quick game
k('quick.variant', 'Rule set', 'Regler')
k('quick.side', 'Your side', 'Din sida')
k('quick.difficulty', 'Difficulty', 'Svårighetsgrad')
k('quick.opponent', 'Opponent', 'Motståndare')
k('quick.random', 'Random', 'Slumpvis')
k('quick.scene', 'Place', 'Plats')
k('quick.mood', 'Weather and time', 'Väder och tid')
k('quick.auto', 'Automatic', 'Automatiskt')
k('quick.custom', 'Custom rules', 'Egna regler')
k('quick.start', 'Start', 'Starta')

# rules (custom options)
k('rule.escape', 'King escapes to', 'Kungen flyr till')
k('rule.escape.corner', 'a corner', 'ett hörn')
k('rule.escape.edge', 'any edge square', 'valfri kantruta')
k('rule.kingArmed', 'Armed king (helps capture)', 'Beväpnad kung (hjälper till att fånga)')
k('rule.kingArmed.true', 'Yes', 'Ja'); k('rule.kingArmed.false', 'No', 'Nej')
k('rule.kingCapture', 'King is captured by', 'Kungen fångas av')
k('rule.kingCapture.four', 'four sides', 'fyra sidor')
k('rule.kingCapture.throne4', 'four at the throne, else two', 'fyra vid tronen, annars två')
k('rule.kingCapture.two', 'two sides', 'två sidor')
k('rule.passThrone', 'Pieces may pass the empty throne', 'Pjäser får passera den tomma tronen')
k('rule.passThrone.true', 'Yes', 'Ja'); k('rule.passThrone.false', 'No', 'Nej')
k('rule.shieldwall', 'Shieldwall captures', 'Sköldmursfångst')
k('rule.shieldwall.true', 'On', 'På'); k('rule.shieldwall.false', 'Off', 'Av')
k('rule.edgeForts', 'Edge forts', 'Kantfästen')
k('rule.edgeForts.true', 'On', 'På'); k('rule.edgeForts.false', 'Off', 'Av')
k('rule.encircle', 'Encirclement', 'Inringning')
k('rule.encircle.true', 'On', 'På'); k('rule.encircle.false', 'Off', 'Av')
k('rule.first', 'Moves first', 'Börjar')
k('rule.first.1', 'Attackers', 'Angriparna'); k('rule.first.2', 'Defenders', 'Försvararna')

# reasons
for r, en, sv in [
    ('escape', 'The king escaped!', 'Kungen flydde!'),
    ('capture', 'The king was captured.', 'Kungen blev fångad.'),
    ('encircled', 'The defenders were encircled.', 'Försvararna blev inringade.'),
    ('fort', 'The king built an unbreakable edge fort.', 'Kungen byggde ett okrossbart kantfäste.'),
    ('no-moves', 'The losing side had no legal move left.', 'Den förlorande sidan hade inga drag kvar.'),
    ('repetition', 'The same position came up three times.', 'Samma ställning uppstod tre gånger.'),
    ('all-captured', 'Every attacker was captured.', 'Alla angripare blev tagna.'),
    ('move-limit', 'The battle lasted too long: a draw.', 'Striden varade för länge: oavgjort.'),
    ('resign', 'A side gave up the fight.', 'En sida gav upp striden.')]:
    k('reason.' + r, en, sv)

# results
k('result.victory', 'Victory!', 'Seger!')
k('result.defeat', 'Defeat', 'Nederlag')
k('result.draw', 'A draw', 'Oavgjort')
k('result.complete', 'The saga is complete!', 'Sagan är fullbordad!')
k('result.sideWins', '{side} win!', '{side} vinner!')
k('result.points', '+{pts} points · saga total {score}', '+{pts} poäng · sagans summa {score}')
k('result.rankUp', 'You are now: {rank}', 'Du är nu: {rank}')
k('result.livesLeft', 'Shields left: {lives}', 'Sköldar kvar: {lives}')
k('result.runOver', 'No shields left: the saga ends here.', 'Inga sköldar kvar: sagan slutar här.')
k('result.next', 'Next level', 'Nästa nivå')
k('result.retry', 'Try again', 'Försök igen')
k('result.again', 'Play again', 'Spela igen')
k('result.submit', 'To the top 10', 'Till topp 10')
k('result.enterName', 'Your name for the sagas', 'Ditt namn i sagorna')

# pause
k('pause.title', 'Paused', 'Paus')
k('pause.resume', 'Resume', 'Fortsätt')
k('pause.restart', 'Restart', 'Börja om')
k('pause.restartQ', 'Start this battle again?', 'Börja om striden?')
k('pause.resign', 'Resign', 'Ge upp')
k('pause.resignQ', 'Give up this battle?', 'Ge upp striden?')
k('pause.quit', 'Main menu', 'Huvudmeny')

# hud
k('hud.yourTurn', 'Your move', 'Ditt drag')
k('hud.thinking', '{name} is thinking…', '{name} funderar…')
k('hud.over', 'Battle over', 'Striden är över')
k('hud.fullscreen', 'Full screen', 'Helskärm')
k('demo.banner', 'Demo', 'Demo')
k('film.skip', 'Skip ▸▸', 'Hoppa över ▸▸')

# actions
for a, en, sv in [('up', 'Cursor up', 'Markör upp'), ('down', 'Cursor down', 'Markör ned'), ('left', 'Cursor left', 'Markör vänster'), ('right', 'Cursor right', 'Markör höger'),
                  ('select', 'Pick up / move piece', 'Välj / flytta pjäs'), ('cancel', 'Cancel selection', 'Avbryt val'), ('hint', 'Hint', 'Tips'), ('undo', 'Undo', 'Ångra'),
                  ('view', '2D / 3D view', '2D- / 3D-vy'), ('camera', '3D camera', '3D-kamera'), ('pause', 'Pause menu', 'Pausmeny'), ('mute', 'Sound on / off', 'Ljud av / på'),
                  ('fullscreen', 'Full screen', 'Helskärm'), ('help', 'Help', 'Hjälp')]:
    k('action.' + a, en, sv)

# toasts
k('toast.no3d', '3D is not available on this device.', '3D finns inte på den här enheten.')
k('toast.noHints', 'No hints left in this battle.', 'Inga tips kvar i den här striden.')
k('toast.noUndos', 'No undos left in this battle.', 'Inga ångringar kvar i den här striden.')
k('toast.muted', 'Sound off', 'Ljud av')
k('toast.unmuted', 'Sound on', 'Ljud på')
k('toast.kingFree', 'Your king sees a way out!', 'Din kung ser en väg ut!')
k('toast.kingThreat', 'Beware: the king can escape!', 'Se upp: kungen kan fly!')
k('toast.reset', 'Done.', 'Klart.')
k('toast.topRank', 'You made the top 10: place {rank}!', 'Du kom in på topp 10: plats {rank}!')

# settings
for tb, en, sv in [('general', 'General', 'Allmänt'), ('display', 'Display', 'Utseende'), ('audio', 'Sound', 'Ljud'), ('controls', 'Controls', 'Kontroller'), ('data', 'Data', 'Data')]:
    k('settings.tab.' + tb, en, sv)
k('settings.language', 'Language', 'Språk')
k('settings.name', 'Your name', 'Ditt namn')
k('settings.namePh', 'e.g. Astrid', 't.ex. Astrid')
k('settings.difficulty', 'Difficulty', 'Svårighetsgrad')
k('settings.avatar', 'Your champion', 'Din kämpe')
k('settings.aiSpeed', 'Opponent tempo', 'Motståndarens tempo')
k('settings.animSpeed', 'Animation speed', 'Animationshastighet')
k('settings.bubbles', 'Speech bubbles', 'Pratbubblor')
k('settings.films', 'Film sequences', 'Filmsekvenser')
k('settings.skipIntro', 'Skip the opening film', 'Hoppa över inledningsfilmen')
k('settings.view', 'View', 'Vy')
k('settings.theme', 'Board and pieces', 'Bräde och pjäser')
k('settings.uiTheme', 'Menu style', 'Menystil')
k('settings.attColor', 'Attacker colour', 'Angriparnas färg')
k('settings.defColor', 'Defender colour', 'Försvararnas färg')
k('settings.accent', 'Accent colour', 'Accentfärg')
k('settings.default', 'Default', 'Standard')
k('settings.scenario', 'Place for quick games', 'Plats för snabbspel')
k('settings.uiScale', 'Text and button size', 'Storlek på text och knappar')
k('settings.quality', 'Graphics quality', 'Grafikkvalitet')
k('settings.coords', 'Show coordinates', 'Visa koordinater')
k('settings.targets', 'Show possible moves', 'Visa möjliga drag')
k('settings.reducedMotion', 'Reduce motion', 'Minska rörelser')
k('settings.fps', 'Show frame rate', 'Visa bildfrekvens')
k('settings.master', 'Volume', 'Volym')
k('settings.music', 'Music', 'Musik')
k('settings.sfx', 'Sound effects', 'Ljudeffekter')
k('settings.mute', 'Mute', 'Tyst')
k('settings.keysHelp', 'Click a key, then press the new key. Each action can have two keys.', 'Klicka på en tangent och tryck sedan den nya. Varje handling kan ha två tangenter.')
k('settings.pressKey', 'Press a key…', 'Tryck en tangent…')
k('settings.resetKeys', 'Default keys', 'Standardtangenter')
k('settings.gamepad', 'Gamepads work too: D-pad or stick moves the cursor, A selects, B cancels, X hint, Y 2D/3D, LB undo, RB camera, Start pauses.', 'Handkontroller fungerar också: styrkors eller spak flyttar markören, A väljer, B avbryter, X tips, Y 2D/3D, LB ångra, RB kamera, Start pausar.')
k('settings.dataText', 'Your progress and settings are kept in this browser.', 'Dina framsteg och inställningar sparas i den här webbläsaren.')
k('settings.resetProgress', 'Reset progress', 'Nollställ framsteg')
k('settings.resetProgressQ', 'Forget all levels, stars, XP, stamina and strength?', 'Glöm alla nivåer, stjärnor, XP, uthållighet och styrka?')
k('settings.resetSettings', 'Reset settings', 'Återställ inställningar')
k('settings.resetSettingsQ', 'Restore all settings to their defaults?', 'Återställ alla inställningar?')
for u, en, sv in [('saga', 'Saga (dark wood)', 'Saga (mörkt trä)'), ('parchment', 'Parchment', 'Pergament'), ('night', 'Northern night', 'Nordisk natt'), ('contrast', 'High contrast', 'Hög kontrast')]:
    k('uitheme.' + u, en, sv)
for q, en, sv in [('auto', 'Automatic', 'Automatisk'), ('low', 'Low', 'Låg'), ('medium', 'Medium', 'Medel'), ('high', 'High', 'Hög')]:
    k('quality.' + q, en, sv)
for sp, en, sv in [('0.25', 'Lightning fast', 'Blixtsnabbt'), ('0.5', 'Fast', 'Snabbt'), ('1', 'Normal', 'Normalt'), ('2', 'Thoughtful', 'Eftertänksamt'), ('4', 'Very slow', 'Mycket långsamt')]:
    k('speed.' + sp, en, sv)

# top 10
k('top.all', 'All', 'Alla')
k('top.loading', 'Reading the rune stones…', 'Läser runstenarna…')
k('top.name', 'Name', 'Namn')
k('top.score', 'Score', 'Poäng')
k('top.level', 'Level', 'Nivå')
k('top.difficulty', 'Difficulty', 'Svårighet')
k('top.date', 'Date', 'Datum')
k('top.empty', 'No sagas are told here yet. Be the first!', 'Inga sagor berättas här än. Bli den första!')
k('top.offline', 'The server is out of reach: showing this device’s list.', 'Servern går inte att nå: visar listan från den här enheten.')

# help
for tb, en, sv in [('howto', 'How to play', 'Så spelar du'), ('rules', 'Rules', 'Regler'), ('variants', 'Rule sets', 'Regelvarianter'), ('campaign', 'Campaign', 'Kampanj'),
                   ('controls', 'Controls', 'Kontroller'), ('history', 'History', 'Historia'), ('about', 'About', 'Om spelet')]:
    k('help.tab.' + tb, en, sv)
k('help.howto.title', 'The king’s table', 'Kungsbrädet')
k('help.howto.text',
  'Hnefatafl ("the king’s table") is the board game of the Vikings. Two unequal armies meet: in the middle the king (the hnefi) and his defenders, around them twice as many attackers.\n'
  'The defenders win when the king escapes (to a corner in most rule sets, to any edge square in some). The attackers win when they capture the king.\n'
  'Click or tap one of your pieces to pick it up: the squares it can reach light up. Click a lit square to move there. Every piece moves like a rook in chess: any number of empty squares in a straight line, never diagonally and never jumping.',
  'Hnefatafl ("kungsbrädet") är vikingarnas brädspel. Två olika stora arméer möts: i mitten kungen (hnefi) och hans försvarare, runt dem dubbelt så många angripare.\n'
  'Försvararna vinner när kungen flyr (till ett hörn i de flesta varianter, till valfri kantruta i några). Angriparna vinner när de fångar kungen.\n'
  'Klicka eller tryck på en av dina pjäser för att ta upp den: rutorna den kan nå lyser upp. Klicka på en upplyst ruta för att flytta dit. Alla pjäser går som tornet i schack: hur många tomma rutor som helst i rak linje, aldrig diagonalt och aldrig över andra pjäser.')
k('help.diagram', 'An attacker closes the trap: the defender between two enemies is captured.', 'En angripare sluter fällan: försvararen mellan två fiender tas.')
k('help.howto.text2',
  'Capture an enemy by trapping it between two of your pieces in a row or column. Only the move that closes the trap captures: you may safely step between two enemies.\n'
  'Use the hint button (💡) when you are stuck and undo (↶) a hasty move; in the campaign their number grows with your strength and stamina. Press V to switch between the 2D and the 3D board.',
  'Du tar en fiende genom att fånga den mellan två av dina pjäser i en rad eller kolumn. Bara draget som sluter fällan tar: du kan själv tryggt ställa dig mellan två fiender.\n'
  'Använd tipsknappen (💡) när du kör fast och ångra (↶) ett förhastat drag; i kampanjen ökar antalet med din styrka och uthållighet. Tryck V för att växla mellan 2D- och 3D-bräde.')
k('help.rules.title', 'The rules', 'Reglerna')
k('help.rules.move', 'Moving', 'Drag')
k('help.rules.move.text', 'The attackers usually move first. Players take turns moving one piece. Pieces move orthogonally any distance over empty squares. There is no passing.', 'Angriparna börjar oftast. Spelarna turas om att flytta en pjäs. Pjäserna går rakt hur långt som helst över tomma rutor. Man får inte stå över.')
k('help.rules.restricted', 'The throne and the corners', 'Tronen och hörnen')
k('help.rules.restricted.text', 'The centre square is the throne. Only the king may stop on it; in some rule sets other pieces may pass over it when it is empty. With corner escape, the four corners are refuges only the king may enter. The throne and the corners are hostile: they help to capture a piece standing next to them.', 'Mittrutan är tronen. Bara kungen får stanna där; i vissa varianter får andra pjäser passera den när den är tom. Vid flykt till hörn är de fyra hörnen tillflykter som bara kungen får gå in i. Tronen och hörnen är fientliga: de hjälper till att fånga en pjäs bredvid dem.')
k('help.rules.capture', 'Capturing', 'Att ta pjäser')
k('help.rules.capture.text', 'A piece is captured when the enemy closes it in between two of their pieces (or one piece and a hostile square) on opposite sides. Several pieces can fall to one move. In Copenhagen rules a whole row of pieces on the edge can be captured by a shieldwall: bracket the row at both ends while every piece in it faces an enemy.', 'En pjäs tas när fienden stänger in den mellan två av sina pjäser (eller en pjäs och en fientlig ruta) på motsatta sidor. Flera pjäser kan falla på ett drag. Med Köpenhamnsregler kan en hel rad längs kanten tas med en sköldmur: stäng raden i båda ändar medan varje pjäs i den har en fiende framför sig.')
k('help.rules.king', 'The king', 'Kungen')
k('help.rules.king.text', 'The armed king helps his defenders capture. In most rule sets he is captured when attackers surround him on all four sides (the empty throne counts as an attacker); in others two attackers are enough, except on or next to the throne. On the edge a king that needs four can never be captured; only encirclement can stop him there.', 'Den beväpnade kungen hjälper sina försvarare att ta pjäser. I de flesta varianter fångas han när angripare omringar honom från alla fyra sidor (den tomma tronen räknas som angripare); i andra räcker två angripare, utom på eller intill tronen. På kanten kan en kung som kräver fyra aldrig fångas; där kan bara inringning stoppa honom.')
k('help.rules.win', 'Winning', 'Att vinna')
k('help.rules.win.text', 'Defenders win when the king reaches a corner (or the edge in edge rule sets), or builds an unbreakable edge fort (Copenhagen). Attackers win by capturing the king or by encircling every defender. A side that cannot move loses. Repeating the same position three times is a draw, or a loss for the defenders in Copenhagen rules. Very long battles end in a draw.', 'Försvararna vinner när kungen når ett hörn (eller kanten i kantvarianter), eller bygger ett okrossbart kantfäste (Köpenhamn). Angriparna vinner genom att fånga kungen eller ringa in alla försvarare. Den som inte kan flytta förlorar. Samma ställning tre gånger blir oavgjort, eller förlust för försvararna med Köpenhamnsregler. Mycket långa strider slutar oavgjort.')
k('help.rules.special', 'Edge forts and encirclement', 'Kantfästen och inringning')
k('help.rules.special.text', 'Edge fort: the king stands on the edge, can still move, and is enclosed by defenders that cannot be captured. Encirclement: the attackers form an unbroken ring around the king and all his defenders, so that none of them can reach the edge.', 'Kantfäste: kungen står på kanten, kan fortfarande flytta och omges av försvarare som inte går att ta. Inringning: angriparna bildar en obruten ring runt kungen och alla hans försvarare, så att ingen av dem kan nå kanten.')
k('help.variants.title', 'Eight rule sets', 'Åtta regelvarianter')
k('help.variants.text', 'Tafl games were played from Ireland to Lapland for a thousand years, and no rule book survives from the Viking age. Hnefa! has the most common reconstructions. In a quick game you can also switch on custom rules and change the escape, the king’s strength and more.', 'Taflspel spelades från Irland till Lappland i tusen år, och ingen regelbok från vikingatiden finns kvar. Hnefa! har de vanligaste rekonstruktionerna. I snabbspel kan du också slå på egna regler och ändra flykten, kungens styrka med mera.')
k('help.v.size', 'Board', 'Bräde')
k('help.v.escape', 'Escape', 'Flykt')
k('help.v.king', 'King captured by', 'Kungen fångas av')
k('help.v.armed', 'Armed king', 'Beväpnad kung')
k('help.v.extras', 'Extras', 'Extra')
k('help.campaign.title', 'The saga of forty battles', 'Sagan om fyrtio strider')
k('help.campaign.text',
  'The campaign follows a young tafl player from a humble village to Valhalla. Ten champions wait along the way, and every tenth level a boss: the draugr of Iceland, the troll of the fjord, Jarl Hrafn the Sea-King and finally the wolf Fenrir at Ragnarök.\n'
  'Each level has its own rule set, side, place and music. You start a saga with a number of shields (lives); a lost battle costs one shield, and when none are left the saga ends and its score goes to the top 10.',
  'Kampanjen följer en ung taflspelare från en enkel by till Valhall. Tio kämpar väntar längs vägen, och var tionde nivå en boss: draugen på Island, trollet i fjorden, jarlen Hrafn sjökungen och till sist ulven Fenrir vid Ragnarök.\n'
  'Varje nivå har sina egna regler, sin sida, plats och musik. Du börjar en saga med ett antal sköldar (liv); en förlorad strid kostar en sköld, och när inga finns kvar är sagan slut och poängen hamnar på topp 10.')
k('help.stats.title', 'XP, stamina and strength', 'XP, uthållighet och styrka')
k('help.stats.text', 'Every won level gives XP, stamina and strength (more for bosses). XP raises your rank, from thrall to legend of the North. Stamina gives more shields per saga and more undos per battle. Strength gives more hints and makes your captures hit bosses harder.', 'Varje vunnen nivå ger XP, uthållighet och styrka (mer för bossar). XP höjer din rang, från träl till Nordens legend. Uthållighet ger fler sköldar per saga och fler ångringar per strid. Styrka ger fler tips och gör att dina fångster skadar bossar mer.')
k('help.difficulty.title', 'Difficulty', 'Svårighetsgrad')
k('help.bosses.title', 'The bosses', 'Bossarna')
k('help.controls.title', 'Controls', 'Kontroller')
k('help.controls.text', 'Play with the mouse or touch, the keyboard or a gamepad. All keys can be changed in Settings → Controls.', 'Spela med mus eller pekskärm, tangentbord eller handkontroll. Alla tangenter kan ändras under Inställningar → Kontroller.')
k('help.gamepad.title', 'Gamepad', 'Handkontroll')
k('help.gamepad.text', 'D-pad or left stick: cursor. A: pick up / move. B: cancel. X: hint. Y: 2D / 3D. LB: undo. RB: 3D camera. Start: pause. In the arcade launcher, hold Select + Start to leave.', 'Styrkors eller vänster spak: markör. A: välj / flytta. B: avbryt. X: tips. Y: 2D / 3D. LB: ångra. RB: 3D-kamera. Start: paus. I arkadstartaren håller du Select + Start för att lämna.')
k('help.touch.title', 'Touch', 'Pekskärm')
k('help.touch.text', 'Tap a piece, then tap where it should go. In 3D, drag to turn the camera and pinch or use the wheel to zoom.', 'Tryck på en pjäs och sedan där den ska gå. I 3D drar du för att vrida kameran och nyper eller använder hjulet för att zooma.')
k('help.history.title', 'A thousand years of tafl', 'Tusen år av tafl')
k('help.history.text',
  'Tafl games came to Scandinavia before the Viking age and spread with the Norse to Iceland, the British Isles and beyond. Boards and pieces of bone, glass and amber have been found in graves, among them the Ballinderry board from Ireland and the pieces from the Birka graves in Sweden.\n'
  'The sagas mention hnefatafl often: kings play it, quarrel over it and even settle feuds with it. When chess arrived around the year 1100 it slowly pushed tafl aside, but in Lapland the Sami still played tablut in 1732, when the young Carl Linnaeus wrote down its rules on his journey. That note is the most complete description we have, and the root of most modern reconstructions.\n'
  'The Copenhagen and Fetlar rules were drawn up in the twentieth century by players who brought the game back to life. Today hnefatafl is played in clubs and tournaments around the world.',
  'Taflspel kom till Skandinavien före vikingatiden och spreds med nordborna till Island, de brittiska öarna och längre bort. Bräden och pjäser av ben, glas och bärnsten har hittats i gravar, bland annat Ballinderrybrädet från Irland och pjäserna från Birkas gravar i Sverige.\n'
  'Sagorna nämner ofta hnefatafl: kungar spelar det, grälar om det och avgör till och med fejder med det. När schacket kom runt år 1100 trängde det långsamt undan tafl, men i Lappland spelade samerna fortfarande tablut 1732, då den unge Carl Linnaeus skrev ner reglerna under sin resa. Den anteckningen är den mest fullständiga beskrivning vi har och grunden för de flesta moderna rekonstruktioner.\n'
  'Köpenhamns- och Fetlarreglerna togs fram under 1900-talet av spelare som väckte spelet till liv igen. I dag spelas hnefatafl i klubbar och turneringar över hela världen.')
k('help.about.text',
  'Hnefa! is a free game under the GNU GPL v3. All graphics, animations and music are generated in your browser, in code. Fonts: Cinzel, Metamorphous and Alegreya Sans (SIL Open Font License). 3D: three.js (MIT).\n'
  'Played inside the arcade launcher, hold Esc (or Select + Start on a gamepad) to return to the arcade.',
  'Hnefa! är ett fritt spel under GNU GPL v3. All grafik, alla animationer och all musik skapas i din webbläsare, i kod. Typsnitt: Cinzel, Metamorphous och Alegreya Sans (SIL Open Font License). 3D: three.js (MIT).\n'
  'I arkadstartaren håller du in Esc (eller Select + Start på en handkontroll) för att gå tillbaka till arkaden.')

here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'web', 'i18n')
for idx, lang in enumerate(['en', 'sv']):
    with open(os.path.join(out, lang + '.json'), 'w', encoding='utf-8') as f:
        json.dump({key: v[idx] for key, v in T.items()}, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
print(len(T), 'keys')
