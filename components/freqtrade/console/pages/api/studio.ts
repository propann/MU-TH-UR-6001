import type { NextApiRequest, NextApiResponse } from 'next';
import { isAuthorizedRequest } from './auth';
import { rackAgentGet } from '../../lib/rack-agent-client';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!isAuthorizedRequest(req)) return res.status(401).json({ message: 'Authentification requise' });
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Méthode refusée' });
  }
  const file = req.query.file;
  if (file !== undefined && (typeof file !== 'string' || !/^[A-Za-z0-9_]{1,120}\.py$/.test(file))) {
    return res.status(400).json({ message: 'Nom invalide' });
  }
  try {
    const payload = await rackAgentGet(file ? '/studio/source/' + file : '/studio');
    return res.status(200).json(payload);
  } catch {
    return res.status(503).json({ message: 'Strategy Studio indisponible' });
  }
}
