import apiApp from '../src/server/apiApp';

export default function handler(req: any, res: any) {
  return apiApp(req, res);
}
