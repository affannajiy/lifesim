/**
 * Names and the home country.
 *
 * Content, not engine: the engine is handed this pool and never imports it, so
 * a test can pass a pool of one name and a future version can pass a different
 * country's pool without an engine change.
 */

import type { NamePool } from '../engine/types';

/**
 * v1 runs one country. Multiple countries are out of scope, but the seam is
 * here: `newGame` takes a country and a name pool, and neither is hardcoded
 * anywhere in the engine.
 */
export const DEFAULT_COUNTRY = 'the United States';

export const NAME_POOL: NamePool = {
  male: [
    'Adam', 'Adrian', 'Alan', 'Andre', 'Anthony', 'Arthur', 'Benjamin',
    'Bernard', 'Caleb', 'Cameron', 'Carlos', 'Charles', 'Christopher', 'Daniel',
    'David', 'Dennis', 'Dominic', 'Douglas', 'Edward', 'Elias', 'Eric', 'Ethan',
    'Felix', 'Francis', 'Gabriel', 'George', 'Gregory', 'Harold', 'Henry',
    'Hugo', 'Ian', 'Isaac', 'Jacob', 'James', 'Jason', 'Jeremy', 'Joel', 'John',
    'Jonah', 'Joseph', 'Julian', 'Keith', 'Kenneth', 'Leo', 'Louis', 'Malcolm',
    'Marcus', 'Martin', 'Mason', 'Matthew', 'Micah', 'Michael', 'Nathan',
    'Nicholas', 'Noel', 'Oliver', 'Omar', 'Oscar', 'Patrick', 'Paul', 'Peter',
    'Philip', 'Ralph', 'Raymond', 'Reuben', 'Richard', 'Robert', 'Roland',
    'Samuel', 'Sean', 'Silas', 'Simon', 'Stephen', 'Theodore', 'Thomas',
    'Timothy', 'Tobias', 'Victor', 'Vincent', 'Walter', 'Wesley', 'William',
  ],
  female: [
    'Abigail', 'Adele', 'Agnes', 'Alice', 'Amara', 'Amelia', 'Anna', 'Audrey',
    'Beatrice', 'Bianca', 'Bridget', 'Camille', 'Carmen', 'Caroline', 'Cecilia',
    'Charlotte', 'Claire', 'Clara', 'Colette', 'Daphne', 'Delia', 'Diana',
    'Dorothy', 'Edith', 'Eleanor', 'Elena', 'Elise', 'Emily', 'Esther', 'Eve',
    'Fiona', 'Frances', 'Freya', 'Genevieve', 'Grace', 'Hannah', 'Harriet',
    'Hazel', 'Helen', 'Imogen', 'Irene', 'Iris', 'Isabel', 'Jane', 'Joan',
    'Josephine', 'Judith', 'Julia', 'Katherine', 'Laura', 'Leah', 'Lena',
    'Lillian', 'Louise', 'Lucy', 'Mabel', 'Margaret', 'Marian', 'Martha',
    'Mary', 'Maya', 'Miriam', 'Naomi', 'Nadia', 'Nora', 'Olive', 'Paula',
    'Pearl', 'Phoebe', 'Priya', 'Rachel', 'Rebecca', 'Rosa', 'Ruth', 'Sabine',
    'Sarah', 'Selma', 'Sophia', 'Stella', 'Susan', 'Sylvia', 'Tessa', 'Thea',
    'Vera', 'Violet', 'Wendy', 'Yvonne', 'Zara',
  ],
  surnames: [
    'Abbott', 'Adler', 'Alvarez', 'Bailey', 'Barnes', 'Bennett', 'Blackwood',
    'Bloom', 'Booker', 'Brennan', 'Cabrera', 'Calloway', 'Carver', 'Chandler',
    'Chapman', 'Clarke', 'Colton', 'Conway', 'Cortez', 'Dalton', 'Delgado',
    'Donnelly', 'Doyle', 'Draper', 'Dunn', 'Eaton', 'Ellery', 'Ellis',
    'Everett', 'Farrell', 'Fenwick', 'Fisher', 'Fletcher', 'Foster', 'Gallagher',
    'Garrett', 'Gibbons', 'Gilmore', 'Grant', 'Hale', 'Halloran', 'Hammond',
    'Harper', 'Hayes', 'Herrera', 'Hollis', 'Hughes', 'Ingram', 'Iqbal',
    'Jarvis', 'Kaminski', 'Keller', 'Kerr', 'Kimura', 'Lambert', 'Langley',
    'Larsen', 'Leary', 'Lindqvist', 'Lowell', 'Mackenzie', 'Maddox', 'Mahoney',
    'Marsh', 'Mercer', 'Monroe', 'Moreau', 'Nakamura', 'Newton', 'Norris',
    'Okafor', 'Oliveira', 'Osborne', 'Palmer', 'Parrish', 'Pemberton', 'Quinn',
    'Ramsey', 'Redding', 'Reyes', 'Rhodes', 'Ridley', 'Rosales', 'Sandoval',
    'Sawyer', 'Sheridan', 'Sinclair', 'Slater', 'Stanton', 'Sutcliffe',
    'Tanaka', 'Thornton', 'Vance', 'Vasquez', 'Wainwright', 'Whitfield',
    'Winslow', 'Yates', 'Zamora',
  ],
};
