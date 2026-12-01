export const sigilCompositionReference = {
	source: "https://html-classic.itch.zone/html/4401192/bin/Celestial.js",
	sha256: "1cbada381497abe943c815ce1c090a76d553eba49ddd4a327a04ba2941ac9740",
	cases: [
		{
			input: { root: "mixed", complexity: "simple", seed: "1029519570" },
			expected:
				"85563dac59f45ef1c3bb2bb29b78b3c31e5b6c30f00ae09ac670a0dc1679da72",
		},
		{
			input: { root: "mixed", complexity: "simple", seed: "2147483646" },
			expected:
				"1d1cbf6af5759176ffa60b5c1f28b329d08a94048b1740a757438c2bf9d6c8ee",
		},
		{
			input: { root: "mixed", complexity: "regular", seed: "1029519570" },
			expected:
				"5d8c75919202f7f44779b4bbbc4e13665a6d86bb30925ac3ad3b4c35c60355c5",
		},
		{
			input: { root: "mixed", complexity: "regular", seed: "2147483646" },
			expected:
				"56b146d27cb7b8b370f30edabb485ce3799546c03f4849454ca4253435ba4c44",
		},
		{
			input: { root: "mixed", complexity: "complex", seed: "2147483646" },
			expected:
				"c1b8b0f58100d32d0f45cf17c43306d5ca6fd7b93750ce890f61227d57ddbe3d",
		},
		{
			input: { root: "circle", complexity: "simple", seed: "2" },
			expected:
				"49b913b145eef02de20f071c40f685ca5196081c68ed97c03ccfc40d620a9638",
		},
		{
			input: { root: "circle", complexity: "regular", seed: "2" },
			expected:
				"1a574e9cae89a9b3e9540fad81fe0badb07df0ac41d3cfbd92b8ce43e142d142",
		},
		{
			input: { root: "circle", complexity: "complex", seed: "2147483646" },
			expected:
				"5bc941fa56a72db765593c2e8d574be3525de6f2ccce49c1e406e5a5ebb00f79",
		},
		{
			input: { root: "arrow", complexity: "simple", seed: "316775253" },
			expected:
				"5c5f65083ea098450ca8a3181057d850556a606bb1638dd3e25f2bf2b0259ecc",
		},
		{
			input: { root: "arrow", complexity: "regular", seed: "2" },
			expected:
				"00de290165f1f563689aa040b5477921da1a67e10b08e5b5bb1cf9aa079dc27a",
		},
		{
			input: { root: "arrow", complexity: "complex", seed: "1" },
			expected:
				"be2a49dcd2359bc82deea5339146176fef4227eb2b7a5ab2d2dffe6fd8e2b5e8",
		},
		{
			input: { root: "cross", complexity: "simple", seed: "554356692" },
			expected:
				"4a63fb9bcbbd648409d2c77d54e92173e40a2d1a75f726c0754993ca93745fce",
		},
		{
			input: { root: "cross", complexity: "simple", seed: "1" },
			expected:
				"08bd4fc31618e19bf040b17efe758d83546e22f6b2b24cfee01532d971e6cc92",
		},
		{
			input: { root: "cross", complexity: "regular", seed: "2147483646" },
			expected:
				"9efa74944aa5d135057f9cae160676203f5a0ea6373eb4ba66f2091cd46e4ff9",
		},
		{
			input: { root: "cross", complexity: "regular", seed: "1" },
			expected:
				"08bd4fc31618e19bf040b17efe758d83546e22f6b2b24cfee01532d971e6cc92",
		},
		{
			input: { root: "cross", complexity: "complex", seed: "2147483646" },
			expected:
				"e8a3ea21d81440124fb67ddef942dc229fcedb3abdd745544b5ed66328cc9fc5",
		},
		{
			input: { root: "cross", complexity: "complex", seed: "1" },
			expected:
				"613062bcfc6ce127642c990b26e0be5f17c2ff2a5199b543cbb8c13b005b2623",
		},
		{
			input: { root: "trident", complexity: "simple", seed: "2147483646" },
			expected:
				"96a0f50cf63c7bfdf40c2d0ad504d3c9f4ad55c094d95a7a6c1b151a2482cf80",
		},
		{
			input: { root: "trident", complexity: "regular", seed: "1029519570" },
			expected:
				"660d4c0d2b774d99c7e4b8b3eca360d0b4d7222f54c9e989673072e03a2e4f21",
		},
		{
			input: { root: "trident", complexity: "complex", seed: "2147483646" },
			expected:
				"5b7ce6a01e7c589517bf2922acc01a3be7023d2521d22bc5a8e8acec12abbfcb",
		},
		{
			input: { root: "triangle", complexity: "simple", seed: "1029519570" },
			expected:
				"035b48904e2caba0f2714c26727a36c0e41cffa2d35a3bbdeaf9c21c401e5985",
		},
		{
			input: { root: "triangle", complexity: "regular", seed: "1029519570" },
			expected:
				"c778f1778f3330c4ed779f106ce3055760e46118a271c553fc700ba25bc9ad50",
		},
		{
			input: { root: "triangle", complexity: "complex", seed: "791938131" },
			expected:
				"4b8ae2674ba6ff846b84984ca7f4a3e26a25eb5f11b5399e530207eef3361958",
		},
		{
			input: { root: "pole", complexity: "simple", seed: "2" },
			expected:
				"ebca7703579acf9c724826fae9174eb32bac9cbed3edb7fb8492302852466804",
		},
		{
			input: { root: "pole", complexity: "regular", seed: "2" },
			expected:
				"ebca7703579acf9c724826fae9174eb32bac9cbed3edb7fb8492302852466804",
		},
		{
			input: { root: "pole", complexity: "complex", seed: "1187907196" },
			expected:
				"2758ac27141e5bf3ca6f444020f588c7cc01a811c54ae03021d5ee7b025fe8db",
		},
		{
			input: { root: "crescent", complexity: "simple", seed: "1504682448" },
			expected:
				"c2fc13714388608d448bed3a64ab9940aff73adbfcb7d56278110f37d09d975e",
		},
		{
			input: { root: "crescent", complexity: "regular", seed: "2" },
			expected:
				"c71e29abcac68054fb3675cd391fab0e2427ba7fa6672ef1c9d26a7fb34ccb6f",
		},
		{
			input: { root: "crescent", complexity: "complex", seed: "2" },
			expected:
				"db9aceff375adaaf279b23561eb137c9e2c103afb44e7ed42f61fad33af683ca",
		},
		{
			input: { root: "star", complexity: "simple", seed: "1663070074" },
			expected:
				"ed855ef75565f8c559a51b8b6716edfb4e026553466218b2ef099679d1e0bb03",
		},
		{
			input: { root: "star", complexity: "regular", seed: "475162879" },
			expected:
				"21cc2cdcb53f216ba3a4fc2be8c5660548fe4ab4e0bbf232de59b11f1349958a",
		},
		{
			input: { root: "star", complexity: "complex", seed: "1029519570" },
			expected:
				"7809e9cfdc1e15eabc6ed8cbad73a3fa6bec42c92908831f090501437d953680",
		},
		{
			input: { root: "tail", complexity: "simple", seed: "475162879" },
			expected:
				"0ef7f99c31dadceaae82197cf4e87eaaf456ec9ad12ec5850d37f3f6a4b3935d",
		},
		{
			input: { root: "tail", complexity: "regular", seed: "475162879" },
			expected:
				"87a23c0b278e53287f8f766961b1b89ce84bcb02c742a2dfafa862369471ddcf",
		},
		{
			input: { root: "tail", complexity: "complex", seed: "791938131" },
			expected:
				"1b4f8c789330cb92008130bfa29db3f54636c59d1580cb6fea5e4778ac0ee261",
		},
		{
			input: { root: "eagle", complexity: "simple", seed: "1029519570" },
			expected:
				"ce7425e619907a8106f662131aa260892c063dc4cf7f1f467eb4286e94e24f6d",
		},
		{
			input: { root: "eagle", complexity: "regular", seed: "1029519570" },
			expected:
				"987e9abee7b6275dc0a1565df6bb141933a9fc2a45a31592bce50c51786d1f1b",
		},
		{
			input: { root: "eagle", complexity: "complex", seed: "1029519570" },
			expected:
				"987e9abee7b6275dc0a1565df6bb141933a9fc2a45a31592bce50c51786d1f1b",
		},
		{
			input: { root: "contact", complexity: "simple", seed: "1029519570" },
			expected:
				"5e8ada2d16154cf5b5bfcba67250ba2a2abc2245b7685b8feae632d8714f7238",
		},
		{
			input: { root: "contact", complexity: "regular", seed: "1029519570" },
			expected:
				"6765e0f80437b3abfee617d58d2212a37c632568dbe52800756cbbe3e03a69cf",
		},
		{
			input: { root: "contact", complexity: "complex", seed: "1108713383" },
			expected:
				"ac3a6588cb534f88190c288e7ec42d1b95aabfe119eab2e83cc604dd2d6b5200",
		},
		{
			input: { root: "gem", complexity: "simple", seed: "2" },
			expected:
				"bba4eff5278f39407faae6f68145744ee5907b79fae8ce5cd1db1538edaf23b7",
		},
		{
			input: { root: "gem", complexity: "regular", seed: "1029519570" },
			expected:
				"5387d668185395c99c83fc6995deb0e1dd6c7937045f900305035c809dd4d45e",
		},
		{
			input: { root: "gem", complexity: "complex", seed: "791938131" },
			expected:
				"e1c2630383a3346964ebd9499f5d846aaa02dfc1ef44eb16833ecf64e0703448",
		},
		{
			input: { root: "rotator", complexity: "simple", seed: "1029519570" },
			expected:
				"eca563adee91d06958e8205f2f6e4f68f5f1ccd60a0b2b45494bd08b2ab2a399",
		},
		{
			input: { root: "rotator", complexity: "regular", seed: "1029519570" },
			expected:
				"0a9866e4065473c56c52ae9a41253ce23a286c076c41750acb771d9b2d0a14cd",
		},
		{
			input: { root: "rotator", complexity: "complex", seed: "2147483646" },
			expected:
				"b014649745f71f1bb6773c5b19de715d91b001d4d0ef99cd26b3b5f077813845",
		},
		{
			input: { root: "sickle", complexity: "simple", seed: "1425488635" },
			expected:
				"0af2645da821f7cc7d68ab7eec1daba109ab57965095c8556d6fe47753bdc351",
		},
		{
			input: { root: "sickle", complexity: "regular", seed: "237581440" },
			expected:
				"7a7e648c289a904d79d129243dff379244d8c243dbb7580044be4b1c704b4185",
		},
		{
			input: { root: "sickle", complexity: "complex", seed: "237581440" },
			expected:
				"7a7e648c289a904d79d129243dff379244d8c243dbb7580044be4b1c704b4185",
		},
		{
			input: { root: "lightning", complexity: "simple", seed: "395969066" },
			expected:
				"4be3258d9c80c617af6284ea5389dd44e3f1332485826197b42ca6ac42883862",
		},
		{
			input: { root: "lightning", complexity: "regular", seed: "475162879" },
			expected:
				"a7a2d715f133ff09f4d04f6148524f2cf4f466d37bc1153252bb224b3419483f",
		},
		{
			input: { root: "lightning", complexity: "complex", seed: "791938131" },
			expected:
				"ed85162136fb900fbefeabc46ed65e060c8cc19fa1871191f363f30ddb08af2a",
		},
		{
			input: { root: "dot", complexity: "simple", seed: "1" },
			expected:
				"6eb4266d4537dc1605295511472944b5b6dbe6d1b91f885717fa593b1db31f93",
		},
		{
			input: { root: "dot", complexity: "regular", seed: "1" },
			expected:
				"6eb4266d4537dc1605295511472944b5b6dbe6d1b91f885717fa593b1db31f93",
		},
		{
			input: { root: "dot", complexity: "complex", seed: "1" },
			expected:
				"6eb4266d4537dc1605295511472944b5b6dbe6d1b91f885717fa593b1db31f93",
		},
		{
			input: { root: "horns", complexity: "simple", seed: "1" },
			expected:
				"cb25a99d5b10e038a73868fd64cd0a49b2111739d45d37d8975c655bd3dc3021",
		},
		{
			input: { root: "horns", complexity: "regular", seed: "2" },
			expected:
				"9b3ba58d5bb97cd2132b782ded884ebddb9260049ad7249dc0b8c52c999d1993",
		},
		{
			input: { root: "horns", complexity: "complex", seed: "2" },
			expected:
				"533af44f8396a647ee15cc87253d8c145b645e3d9962ce794942a2f595bb3973",
		},
		{
			input: { root: "lid", complexity: "simple", seed: "1" },
			expected:
				"5b9faf9dc05869c93788f24074eedf6bb9078fdb4fcd4587057cee624e2fc7eb",
		},
		{
			input: { root: "lid", complexity: "regular", seed: "1" },
			expected:
				"5b9faf9dc05869c93788f24074eedf6bb9078fdb4fcd4587057cee624e2fc7eb",
		},
		{
			input: { root: "lid", complexity: "complex", seed: "1" },
			expected:
				"5b9faf9dc05869c93788f24074eedf6bb9078fdb4fcd4587057cee624e2fc7eb",
		},
		{
			input: { root: "bracket", complexity: "simple", seed: "1" },
			expected:
				"9247dbf2c61033a60bc0935b8bf5218938c2a543059753a9254f1f914b7944da",
		},
		{
			input: { root: "bracket", complexity: "regular", seed: "1" },
			expected:
				"9247dbf2c61033a60bc0935b8bf5218938c2a543059753a9254f1f914b7944da",
		},
		{
			input: { root: "bracket", complexity: "complex", seed: "1" },
			expected:
				"9247dbf2c61033a60bc0935b8bf5218938c2a543059753a9254f1f914b7944da",
		},
		{
			input: { root: "fire", complexity: "simple", seed: "1" },
			expected:
				"716a09cf1fb52adf61b806a0a1a50eb03aac997b4c5c131d804176ddd4122ebf",
		},
		{
			input: { root: "fire", complexity: "regular", seed: "1" },
			expected:
				"716a09cf1fb52adf61b806a0a1a50eb03aac997b4c5c131d804176ddd4122ebf",
		},
		{
			input: { root: "fire", complexity: "complex", seed: "1" },
			expected:
				"716a09cf1fb52adf61b806a0a1a50eb03aac997b4c5c131d804176ddd4122ebf",
		},
		{
			input: { root: "stop", complexity: "simple", seed: "1" },
			expected:
				"04094ed66bc8d98513ffe6b668397f0309235e6702d06c20e608576ed5bb53a5",
		},
		{
			input: { root: "stop", complexity: "regular", seed: "1" },
			expected:
				"04094ed66bc8d98513ffe6b668397f0309235e6702d06c20e608576ed5bb53a5",
		},
		{
			input: { root: "stop", complexity: "complex", seed: "1" },
			expected:
				"04094ed66bc8d98513ffe6b668397f0309235e6702d06c20e608576ed5bb53a5",
		},
		{
			input: { root: "eye", complexity: "simple", seed: "1" },
			expected:
				"0a09a3e48adc40dfd77d483f7bd4d111f164f64d8ec2be563073440035fa629d",
		},
		{
			input: { root: "eye", complexity: "regular", seed: "1" },
			expected:
				"0a09a3e48adc40dfd77d483f7bd4d111f164f64d8ec2be563073440035fa629d",
		},
		{
			input: { root: "eye", complexity: "complex", seed: "1" },
			expected:
				"0a09a3e48adc40dfd77d483f7bd4d111f164f64d8ec2be563073440035fa629d",
		},
	],
} as const
