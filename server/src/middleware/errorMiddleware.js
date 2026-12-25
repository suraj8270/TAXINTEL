export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function globalErrorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const isDbError =
    err.name === 'MongooseServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    err.message?.includes('Could not connect to any servers');

  if (isDbError) {
    return res.status(503).json({
      success: false,
      message:
        'Database temporarily unreachable. Check MongoDB Atlas Network Access IP whitelist or connection string.',
    });
  }

  console.error('[TaxIntel API Error]:', err.message || err);

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
}