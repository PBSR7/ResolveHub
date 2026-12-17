import { ZodError } from 'zod';
export function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Please check the submitted fields.',
      errors: err.issues.map((i) => ({
        field: i.path.join('.') || 'request',
        message: i.message,
      })),
    });
  }
  if (err.code === 11000)
    return res.status(409).json({ message: 'An account with that email already exists.' });
  if (err.name === 'VersionError')
    return res.status(409).json({ message: 'This ticket changed. Refresh and try again.' });
  if (err.name === 'ValidationError' || err.name === 'CastError')
    return res.status(400).json({ message: 'Invalid data.' });
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ message: 'Malformed JSON.' });
  if (err.type === 'entity.too.large')
    return res.status(413).json({ message: 'Request is too large.' });
  const status =
    Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res
    .status(status)
    .json({ message: status === 500 ? 'Something went wrong. Please try again.' : err.message });
}
