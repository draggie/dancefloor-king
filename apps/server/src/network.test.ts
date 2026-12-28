import type { NetworkInterfaceInfo } from 'node:os';
import { expect, it } from 'vitest';
import { lanAddress, phoneOrigin } from './network.ts';

const v4 = (address: string, internal = false) =>
  [{ address, internal, family: 'IPv4' }] as unknown as NetworkInterfaceInfo[];

it('prefers the home network over VPN adapters', () => {
  expect(lanAddress({ lo0: v4('127.0.0.1', true), utun4: v4('10.8.0.2'), en0: v4('192.168.1.20') })).toBe('192.168.1.20');
  expect(lanAddress({ lo0: v4('127.0.0.1', true) })).toBeNull();
});

it('never sends phones to localhost when a home address is known', () => {
  expect(phoneOrigin('localhost:3000', 3000, undefined, '192.168.1.20')).toBe('http://192.168.1.20:3000');
  expect(phoneOrigin('192.168.1.7:3000', 3000, undefined, '10.0.0.5')).toBe('http://192.168.1.7:3000');
  expect(phoneOrigin('x', 3000, 'https://gra.example/')).toBe('https://gra.example');
});
