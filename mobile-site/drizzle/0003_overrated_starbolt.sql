CREATE TABLE `backup_limits` (
	`slot` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`used` integer NOT NULL
);
