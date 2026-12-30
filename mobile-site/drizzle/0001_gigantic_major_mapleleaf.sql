CREATE TABLE `journeys` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`flow` text NOT NULL,
	`visitor` text NOT NULL,
	`day` integer NOT NULL,
	`channel` text NOT NULL,
	`kind` text NOT NULL,
	`step` integer NOT NULL,
	`qa` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `journeys_flow_unique` ON `journeys` (`flow`);--> statement-breakpoint
CREATE INDEX `journey_period` ON `journeys` (`qa`,`day`,`visitor`);--> statement-breakpoint
CREATE INDEX `journey_cleanup` ON `journeys` (`day`);