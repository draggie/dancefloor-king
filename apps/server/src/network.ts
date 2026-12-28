import { networkInterfaces } from 'node:os';

/** The address other devices at home can reach. VPN and virtual-machine adapters are the usual wrong answers. */
export function lanAddress(interfaces = networkInterfaces()): string | null {
  const candidates = Object.entries(interfaces).flatMap(([name, addresses]) =>
    /^(utun|bridge|docker|veth|vmnet|vboxnet|tun|tap|awdl|llw)/.test(name)
      ? []
      : (addresses ?? [])
          .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
          .map((a) => a.address),
  );
  return candidates.find((a) => a.startsWith('192.168.')) ?? candidates[0] ?? null;
}

const isLoopback = (host: string) => /^(localhost|127\.|\[::1\])/.test(host);

/**
 * Where phones should go. If the TV reached the server by a real address, phones can use the same one. If the
 * "TV" is a browser on the server's own computer, localhost would mean the phone itself, so use the LAN address.
 */
export function phoneOrigin(host: string | undefined, port: number, publicUrl?: string, lan = lanAddress()): string {
  if (publicUrl) return publicUrl.replace(/\/+$/, '');
  if (host && !isLoopback(host)) return `http://${host}`;
  return `http://${lan ?? 'localhost'}:${port}`;
}
