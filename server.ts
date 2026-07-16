import express, { type Request, type Response } from 'express';
import { exec } from 'child_process';

/**
 * Live deployment infrastructure — do not remove. Nothing in this repo starts it;
 * the deploy host does, with `node server.ts` (needs Node >= 22.18 for type
 * stripping — see `engines`). It shells out to `./bin/webhook.sh` by relative path,
 * so it must be started from the repo root.
 */
const app = express();
const PORT = 3333;

app.use(express.json());

app.post('/webhook', (_req: Request, res: Response) => {
  exec('./bin/webhook.sh', (error, stdout) => {
    if (error) {
      console.error(`Execution error: ${error}`);
      return res.status(500).send(`Error: ${error.message}`);
    }
    res.status(200).send(`Output: ${stdout}`);
  });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
