const { z } = require('zod');

const idSchema = z.coerce.number().int().positive();

const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const part of ['params', 'query', 'body']) {
    if (schemas[part]) req.valid[part] = schemas[part].parse(req[part] ?? {});
  }
  next();
};

module.exports = { validate, idSchema, z };
