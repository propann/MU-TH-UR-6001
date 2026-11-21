import type { NextApiRequest, NextApiResponse } from 'next';
import { isAuthorizedRequest } from './auth';
import { readObsidian } from '../../lib/obsidian-reader';
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {res.setHeader('Allow', 'GET');return res.status(405).json({error: 'Lecture seule'});}
  if (!isAuthorizedRequest(req)) return res.status(401).json({error: 'Accès interne refusé'});
  const params = new URL(req.url || '/', 'http://quant.local').searchParams;
  try {return res.status(200).json(await readObsidian(params.get('section') || 'overview', params));}
  catch {return res.status(503).json({error: 'Données indisponibles ou dry-run non confirmé', readOnly: true});}
}
