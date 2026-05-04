#!/bin/bash

# Database configuration
DB_NAME="nxtlms_db"
DB_USER="postgres"
BACKUP_DIR="/root/backups/lms"
DATE=$(date +%Y-%m-%d_%H-%M-%S)
BACKUP_FILE="$BACKUP_DIR/backup_$DATE.sql.gz"

# Create backup directory if it doesn't exist
mkdir -p $BACKUP_DIR

# Perform backup
echo "Starting backup of $DB_NAME..."
pg_dump -U $DB_USER $DB_NAME | gzip > $BACKUP_FILE

if [ $? -eq 0 ]; then
    echo "Backup successful: $BACKUP_FILE"
else
    echo "Backup failed!"
    exit 1
fi

# Retention: Delete backups older than 7 days
find $BACKUP_DIR -type f -name "backup_*.sql.gz" -mtime +7 -delete
echo "Cleanup of old backups completed."
