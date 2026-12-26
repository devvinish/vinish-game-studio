// The text of the About dialog and of the page under the studio (tools/page.mjs), written once.
import { EDITION as E } from './edition.js';
export const ABOUT = [
  ['What is Game Studio?', ['Game Studio is a free tool to build your own game online. It runs in your browser: there is nothing to install and no account to make. You can build 3D games and 2D games, and mix both in one game.', 'You do not need to know how to code. You place things in a level, give them behaviours such as "drive", "chase" or "open", and write simple rules such as "when a coin is picked up, add 10 to the score". If you do know JavaScript, you can add your own scripts.']],
  ['What games can I build?', ['Start from a blank 3D or 2D game, or take a finished one and change it. Racing games, platformers, shooters, puzzles, tower defence, adventures seen from above, space shooters and brick breakers can all be made with the same tools.']],
  ['What is in it', [[
    'A level editor for 3D and 2D, with as many levels as you like', 'Ground shaping, roads, water, sky, weather, day and night', 'Tile painting, layers and moving backgrounds for 2D levels', 'Behaviours for players, enemies, cars, doors, coins, traps and more', 'Rules without code, and scripts for those who want them', 'A start menu, score panels and winning screens that you design yourself', 'Keyboard, mouse, gamepad and touch controls in every game']]],
  ['Models, sounds and pictures', [E.library]],
  ['What do I get when I download?', ['The whole game with all its files: as a zip for your website, as one HTML page that opens with a double click, or as full source code that you can change. It works without the studio.']],
  ['Is it really mine?', [E.licence]],
  ['Is my work private?', ['Yes. Your project is saved in your own browser and is not sent anywhere. That also means that clearing your browser data removes it, so save a project file of work you care about.']],
];
export const HOWTO = {
  start: ['First game', 'You will make a small game that you can play and share.', [
    ['Pick a start. Choose a blank game, or a finished game that you want to change.'], ['Press Play to try it. Press Stop to come back.', 'Play and test'], ['Click a thing in the level. Its settings open on the right.', 'Position'], ['Press Add to put in more: a coin, an enemy, a door.', 'Ready-made things'], ['Choose how the player wins.', 'How to win'], ['Press Download to take the game with you.', 'Download the game']]],
  build: ['Build a level', 'You will fill a level and make it look good.', [
    ['Use the wheel to go closer, and drag with the right mouse button to look round. Lost? Press Reset view.', 'Reset view'], ['Pick the Move tool and drag the arrows of a thing. In 2D levels just drag the thing.', 'Snap to steps'], ['3D: shape the ground, plant trees and draw roads in the World tab.', 'Shape the ground'], ['2D: paint the floor and walls with tiles.', 'Paint tiles'], ['Choose the sky, the time of day and the weather.', 'Weather'], ['Set how the player sees the game.', 'Camera in the game']]],
  alive: ['Make it do things', 'You will make things move, fight, open and give points.', [
    ['Click a thing and press Add a behaviour. "Pick up" makes a coin, "Enemy" makes it attack.', 'Behaviours'], ['Change the numbers of the behaviour until it feels right.', 'Behaviours'], ['Open the Rules tab for things such as "when 10 coins are collected, open the door".', 'New rule'], ['Put the score, a health bar or a clock on the screen.', 'What is shown while playing'], ['Add sounds and music.', 'Music of the level'], ['Add more levels.', 'New level']]],
  share: ['Share it', 'You will put your game where others can play it.', [
    ['Write the name of the game and how to play it.', 'Start menu'], ['Play it once from the start to the end. Try the phone sizes in the bar above the game.', 'Play and test'], ['Press Download and choose "Game for the web".', 'Download the game'], ['Upload the zip to your website or to itch.io.'], ['Save a project file too, so you can go on later.', 'Save a project file']]],
};
