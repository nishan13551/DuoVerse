# DuoVerse

Play 1v1 on two PCs, two phones, or a mix on the same trusted network. One computer runs the match server. Each player uses a separate browser window on their device. Practice works with a CPU opponent.

![Stick Kick gameplay](docs/stick-kick.png)

## Install and play

1. On the host PC install [Node.js](https://nodejs.org/) 22 or newer with npm. Download the [source ZIP](https://github.com/nishan13551/DuoVerse/archive/refs/heads/main.zip) and extract it, or clone this repository.
2. On Windows, double-click **Play.cmd** in the extracted folder. Alternatively run the commands below in a terminal in the project folder on Windows, Linux or macOS.

```sh
npm ci
npm start
```

3. Keep the terminal open. Open http://localhost:8790 on the host. On the second PC or phone, use the **LAN address printed in the terminal** or scan its QR code. Both devices must reach the same server. Only the host needs Node.js. Once installed, the games use locally served assets.
4. Choose **Host a room** on one device. On the other device enter the four-digit room code and press **Join**. The host picks a tab, game, and duration where applicable, then presses **Play**.
5. Use **Menu** as host to change games or **Rematch** after the result. A disconnected player can reload the same tab within 30 seconds. Stop the server with Ctrl+C.

## Modes

| Soccer | Rules |
| --- | --- |
| Classic 1v1 | Dribble into space, tackle and charge shots. |
| Penalty Shootout | Alternate keeper and striker for five turns each, then sudden-death pairs. |
| Stick Kick | Jump for headers and spinning volleys. Shots from your own half loft higher. |
| Power Football | Collect the gold pickup to boost speed and shot strength. |
| Crossbar Challenge | Aim at a moving target on the goal. Five turns each, then sudden-death pairs. |
| Golden Goal | First goal wins. |
| Team Football | Two CPU teammates on each side. Pass to transfer control. |

Classic, Stick Kick, Power and Team offer 2, 3 and 5 minute matches with golden-goal overtime.

| Battle | Rules |
| --- | --- |
| Foam Rush | Three hits per knockout. First to five. |
| Ricochet | Shots bounce off the perimeter. One hit per point. |
| Crown Clash | Spend 20 uncontested seconds inside the center ring. |
| Flag Run | Cross the enemy goal strip and bring the flag back to yours three times. |
| Meteor Dodge | Escape orange impact zones before detonation. First to five. |
| Sumo Surge | Knock the other player out of the shrinking ring. First to five. |

## Controls

- **PC** — WASD moves, mouse aims, Space or left mouse shoots. Release a charged kick to shoot. Shift dashes or dives, E tackles and F passes.
- **Stick Kick** — A and D move, W jumps, Space kicks. Jump and kick together for a bicycle kick. Tap W just before landing to queue the next jump. On touch, use the joystick with Jump and Kick.
- **Touch** — Landscape recommended. Use the left stick and right-side buttons. Tap the field to set an aim point. Drag along the pitch to adjust it. In penalties the keeper uses horizontal movement and Dive.
- **Colors** — The host plays coral and the guest plays teal. A gold circle marks your active player in overhead modes.

## Network and troubleshooting

Use a modern WebGL 2 browser. The default server uses plain HTTP and WebSockets on TCP 8790 and binds all interfaces. Use only on a trusted private LAN. Do not expose it to the public internet or forward ports. Room codes are convenient identifiers. There are no accounts, encrypted transport or persistent saves.

If the second PC cannot connect, check that it is using the host's Wi-Fi or Ethernet address. Localhost on the guest points back to the guest. A VPN, guest Wi-Fi isolation, or a firewall can prevent connections. The QR uses the first detected IPv4 interface. If that is a virtual adapter, type the correct address from the list. No public hosting is required.

## Development

- `server.js` serves an explicit list of files, pairs WebSocket clients, tracks reconnect seats, simulates at 60 steps per second and broadcasts snapshots at about 30 Hz.
- `stick.js` handles Stick Kick movement, ball contacts and crossbars. `public/pitch.js` draws the tropical pitch and articulated players.
- `match.js` contains movement, physics, opponents and game rules. The server decides points. Rendering smooths snapshots and predicts short ball and projectile movement.
- `public/` contains the browser interface, controls and Three.js scenes.
- `classic/` contains the separate original Godot 4.4.1 project for Bros and Panic Button. Import `classic/project.godot` and press F5. It uses a different protocol and cannot enter Arena rooms. Existing native installations do not receive the new modes automatically.

Run `npm test` for simulation and live two-client network checks. The integration test temporarily uses TCP 18917.

### Testing scope

This is an early playable release with simple procedural models. Desktop browser sessions on one computer and mobile WebKit emulation do not establish physical device performance. To check a real network, play across two PCs, swap hosts, test simultaneous movement and shots, reload during a match, compare both scoreboards and rematch. Test physical phone touch controls and frame pacing separately.

## License

The project code is available under the [MIT license](LICENSE). The bundled Bangers font uses the [SIL Open Font License](public/OFL.txt). Background illustrations were generated for DuoVerse. Third-party packages retain their own licenses.
