import dns from 'node:dns/promises'
import net from 'node:net'
import { AppError } from './appError.js'

const BLOCKED_HOSTNAMES = new Set(['localhost', 'localhost.localdomain'])

function ipv4ToInt(ip) {
  return ip
    .split('.')
    .reduce((acc, octet) => ((acc << 8) + Number(octet)) >>> 0, 0)
}

function isInCidr4(ipInt, networkStr, prefixLength) {
  const networkInt = ipv4ToInt(networkStr)
  const mask = prefixLength === 0 ? 0 : (~0 << (32 - prefixLength)) >>> 0
  return (ipInt & mask) === (networkInt & mask)
}

function isPrivateOrReservedIpv4(ip) {
  const ipInt = ipv4ToInt(ip)

  const blockedRanges = [
    ['0.0.0.0', 8],       // Current network
    ['10.0.0.0', 8],      // Private (RFC 1918)
    ['100.64.0.0', 10],   // Carrier-grade NAT (RFC 6598)
    ['127.0.0.0', 8],     // Loopback
    ['169.254.0.0', 16],  // Link-local & cloud metadata (169.254.169.254)
    ['172.16.0.0', 12],   // Private (RFC 1918)
    ['192.0.0.0', 24],    // IETF protocol assignments
    ['192.0.2.0', 24],    // TEST-NET-1
    ['192.88.99.0', 24],  // 6to4 relay anycast
    ['192.168.0.0', 16],  // Private (RFC 1918)
    ['198.18.0.0', 15],   // Benchmarking
    ['198.51.100.0', 24], // TEST-NET-2
    ['203.0.113.0', 24],  // TEST-NET-3
    ['224.0.0.0', 4],     // Multicast
    ['240.0.0.0', 4],     // Reserved / broadcast
  ]

  return blockedRanges.some(([netAddr, prefix]) =>
    isInCidr4(ipInt, netAddr, prefix)
  )
}

function parseIpv6ToGroups(ip) {
  const withoutZone = ip.toLowerCase().split('%')[0]
  let addr = withoutZone

  const lastColon = addr.lastIndexOf(':')
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes('.')) {
    const ipv4Part = addr.slice(lastColon + 1)
    if (!net.isIPv4(ipv4Part)) return null
    const octets = ipv4Part.split('.').map(Number)
    const high = ((octets[0] << 8) | octets[1]).toString(16)
    const low = ((octets[2] << 8) | octets[3]).toString(16)
    addr = `${addr.slice(0, lastColon)}:${high}:${low}`
  }

  const halves = addr.split('::')
  if (halves.length > 2) return null

  const left = halves[0] ? halves[0].split(':') : []
  const right = halves[1] ? halves[1].split(':') : []
  const missing = 8 - (left.length + right.length)

  if (halves.length === 1 && left.length !== 8) return null
  if (halves.length === 2 && missing < 0) return null

  const groups = [
    ...left,
    ...Array(halves.length === 2 ? missing : 0).fill('0'),
    ...right,
  ]

  if (groups.length !== 8) return null
  return groups.map((group) => parseInt(group, 16))
}

function isPrivateOrReservedIpv6(ip) {
  const groups = parseIpv6ToGroups(ip)
  if (!groups) return true

  const isAllZeroPrefix =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0

  // Unspecified (::) and loopback (::1)
  if (isAllZeroPrefix && groups[5] === 0 && groups[6] === 0 && groups[7] <= 1) {
    return true
  }

  // IPv4-mapped IPv6 (::ffff:0:0/96)
  if (isAllZeroPrefix && groups[5] === 0xffff) {
    const ipv4 = `${(groups[6] >> 8) & 0xff}.${groups[6] & 0xff}.${(groups[7] >> 8) & 0xff}.${groups[7] & 0xff}`
    return isPrivateOrReservedIpv4(ipv4)
  }

  // Unique local addresses (fc00::/7, includes AWS IPv6 metadata fd00:ec2::254)
  if ((groups[0] & 0xfe00) === 0xfc00) return true

  // Link-local (fe80::/10)
  if ((groups[0] & 0xffc0) === 0xfe80) return true

  // Multicast (ff00::/8)
  if ((groups[0] & 0xff00) === 0xff00) return true

  return false
}

export function isPrivateOrReservedIp(ip) {
  const version = net.isIP(ip)
  if (version === 4) return isPrivateOrReservedIpv4(ip)
  if (version === 6) return isPrivateOrReservedIpv6(ip)
  return true
}

export async function validateSafeHttpUrl(rawUrl, options = {}) {
  const lookup = options.lookup || dns.lookup

  let parsedUrl
  try {
    parsedUrl = new URL(rawUrl)
  } catch {
    throw new AppError('Target URL is invalid.', 400)
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new AppError('Only http:// and https:// URLs are allowed.', 400)
  }

  const rawHost = parsedUrl.hostname.toLowerCase()
  const hostname =
    rawHost.startsWith('[') && rawHost.endsWith(']')
      ? rawHost.slice(1, -1)
      : rawHost

  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new AppError('Target URL is not allowed for monitoring.', 400)
  }

  const ipVersion = net.isIP(hostname)
  if (ipVersion !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError('Target URL is not allowed for monitoring.', 400)
    }
    return {
      parsedUrl,
      pinnedIp: hostname,
      family: ipVersion,
    }
  }

  let records
  try {
    records = await lookup(hostname, { all: true, verbatim: true })
  } catch (dnsError) {
    const error = new Error('DNS resolution failed')
    error.code = dnsError.code || 'DNS_ERROR'
    error.isDnsFailure = true
    throw error
  }

  if (!Array.isArray(records) || records.length === 0) {
    const error = new Error('DNS resolution returned no addresses')
    error.isDnsFailure = true
    throw error
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AppError('Target URL is not allowed for monitoring.', 400)
    }
  }

  const primary = records[0]
  return {
    parsedUrl,
    pinnedIp: primary.address,
    family: primary.family || net.isIP(primary.address),
  }
}