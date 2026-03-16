const fs = require('fs');
const path = require('path');

let intervalId = null;

function startAutoBackup(dbPath, backupDir) {
  if (intervalId) {
    clearInterval(intervalId);
  }

  const doBackup = () => {
    try {
      const now = new Date();
      const name = `backup_${now.getFullYear()}_${String(
        now.getMonth() + 1
      ).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(
        now.getHours()
      ).padStart(2, '0')}_${String(now.getMinutes()).padStart(2, '0')}.db`;
      const dest = path.join(backupDir, name);
      fs.copyFileSync(dbPath, dest);

      // Rotation: keep latest 5
      const files = fs
        .readdirSync(backupDir)
        .filter((f) => f.startsWith('backup_') && f.endsWith('.db'))
        .sort(); // name includes timestamp so lexical sort works
      if (files.length > 5) {
        const toDelete = files.slice(0, files.length - 5);
        for (const f of toDelete) {
          fs.unlinkSync(path.join(backupDir, f));
        }
      }
    } catch (err) {
      console.error('Auto-backup failed', err);
    }
  };

  // run every 5 minutes
  intervalId = setInterval(doBackup, 5 * 60 * 1000);
  // first backup on startup as well
  doBackup();
}

function restoreBackup(sourcePath) {
  const dbDir = path.dirname(require('path').resolve(sourcePath, '..', '..')); // not used directly
  // In this app, db is always in data/app.db relative to project root; main passes correct file to copy into.
  // This function only returns source path; main handles overwrite.
  const targetPath = path.join(process.cwd(), 'data', 'app.db');
  if (fs.existsSync(sourcePath)) {
    fs.copyFileSync(sourcePath, targetPath);
  }
}

module.exports = {
  startAutoBackup,
  restoreBackup
};

