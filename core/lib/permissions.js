'use strict';
function registerPortalPerms() {}
function requirePortal() { return (req, res, next) => next(); }
function hasPerm() { return true; }
function hasAnyPerm() { return true; }
module.exports = { registerPortalPerms, requirePortal, hasPerm, hasAnyPerm };
