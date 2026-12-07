exports.up = (pgm) => {
  pgm.createIndex('messages', ['receiver_id', 'sent_at']);
};
exports.down = (pgm) => {
  pgm.dropIndex('messages', ['receiver_id', 'sent_at']);
};
