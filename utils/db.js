// Abstração mínima pro JSON flat file
// Se quiser migrar pra SQLite/MongoDB, só troca aqui

const fs = require('fs');
const path = require('path');

function getPath(collection) {
  return path.join(__dirname, '..', 'data', `${collection}.json`);
}

function readAll(collection) {
  try {
    const raw = fs.readFileSync(getPath(collection), 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeAll(collection, data) {
  fs.writeFileSync(getPath(collection), JSON.stringify(data, null, 2));
}

function findById(collection, id) {
  return readAll(collection).find((item) => item.id === id) || null;
}

function findWhere(collection, predicate) {
  return readAll(collection).filter(predicate);
}

function insert(collection, item) {
  const data = readAll(collection);
  data.push(item);
  writeAll(collection, data);
  return item;
}

function updateById(collection, id, updates) {
  const data = readAll(collection);
  const index = data.findIndex((item) => item.id === id);
  if (index === -1) return null;
  data[index] = { ...data[index], ...updates };
  writeAll(collection, data);
  return data[index];
}

function deleteById(collection, id) {
  const data = readAll(collection);
  const filtered = data.filter((item) => item.id !== id);
  if (filtered.length === data.length) return false;
  writeAll(collection, filtered);
  return true;
}

module.exports = { readAll, writeAll, findById, findWhere, insert, updateById, deleteById };