CREATE TABLE `merchant_libraries` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated` integer NOT NULL,
	`manifest` text NOT NULL
);
