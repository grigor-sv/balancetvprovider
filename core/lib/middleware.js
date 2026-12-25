'use strict';
function isAdmin(req) { return Boolean(req.session && req.session.user && req.session.user.role === 'admin'); }
module.exports = { isAdmin };
