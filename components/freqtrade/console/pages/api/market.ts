import type { NextApiRequest, NextApiResponse } from 'next';
import { isAuthorizedRequest } from './auth';
import { rackAgentGet } from '../../lib/rack-agent-client';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!isAuthorizedRequest(req)) return res.status(401).json({message:'Authentification requise'});
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({message:'Méthode refusée'});
  }
  try {
    return res.status(200).json(await rackAgentGet('/market'));
  } catch {
    return res.status(503).json({message:'Données Hyperliquid indisponibles'});
  }
}
