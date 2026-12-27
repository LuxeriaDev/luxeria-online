/* =========================================================================
   Luxeria — LuxRecit : les textes du mode Histoire, montrés par story.js
   -------------------------------------------------------------------------
   Une ligne « nom:texte » est une réplique, les autres sont dites par le livre.
   Noms possibles : un champion ; {koga}, ou celui de sa classe qui le remplace s'il a
   été recruté ; {chef}, le chef des Artistes ; {ami}, la dernière recrue ; {garde}, un
   gardien resté libre. before : pages d'avant combat ; after : page d'après ; clue : indice.
   Le secret, à ne jamais dire avant la page secrète : il n'y a jamais eu de roi.
   TALK : ce que les champions disent pendant le combat. THEORIES : les réponses possibles
   à l'enquête. JOINS : la page de chaque recrue.
   Une scène de film : b image (monde, trone), o point visé (op : écran vertical), a et z
   agrandissement au début et à la fin ; ou w monde peint et c champions ; n qui parle.
   ========================================================================= */
window.LuxRecit = (function () {
  "use strict";

  var ART = ["koga", "prince", "vini"], BETE = ["jay", "braut", "abyss"];

  var INTRO = [
    { b: "monde", o: "50% 50%", a: 1.02, z: 1.14, t: "Il y a longtemps, tout le pays de Luxeria vivait en paix." },
    { b: "monde", o: "62% 58%", a: 1.7, z: 2.5, t: "Un roi veillait sur la Vallée, la Forêt, le Royaume et l'Arène." },
    { b: "trone", o: "50% 45%", a: 1, z: 1.12, t: "Un matin, le trône était vide. Le roi avait disparu." },
    { b: "trone", o: "58% 82%", op: "67% 74%", a: 1.7, z: 2.4, t: "Personne n'a rien vu. Il ne restait que sa couronne." },
    { b: "monde", o: "82% 36%", a: 1.7, z: 2.6, t: "La loi est claire : sans roi, c'est le grand tournoi qui décide. L'équipe gagnante dirigera le pays." },
    { w: "prince", c: ART, n: "prince", t: "Si nous gagnons, plus personne ne se battra à Luxeria." },
    { w: "braut", c: BETE, n: "braut", t: "Un pays qui ne sait plus se battre est un pays perdu. Le plus fort doit régner." },
    { b: "trone", o: "50% 40%", a: 1.15, z: 1.3, face: ["prince", "braut"], t: "La paix ou la guerre. C'est toi qui vas décider." }
  ];

  /* Arrivée dans chaque chapitre. */
  var CHAPTERS = {
    art: [
      [{ b: "monde", o: "14% 60%", a: 1.5, z: 2.4, t: "La Vallée. C'est ici que commence la route du grand tournoi." }, { w: "koga", c: ART, n: "prince", t: "Douze combats nous séparent de la couronne. Restons unis." }],
      [{ b: "monde", o: "62% 56%", a: 1.5, z: 2.5, t: "Le Royaume. Le château du roi s'y dresse, vide et silencieux." }, { w: "vini", c: ART, n: "vini", t: "Pour entrer, il faut d'abord gagner dans l'Arène." }],
      [{ b: "monde", o: "37% 32%", a: 1.5, z: 2.5, t: "La Forêt. Les plus vieux secrets du pays y sont cachés." }, { w: "xixz", c: ART, n: "koga", t: "Trois cristaux ferment la route du tournoi. Il faut les éteindre." }],
      [{ b: "monde", o: "82% 34%", a: 1.5, z: 2.6, t: "L'Arène. Tout le pays est venu voir qui recevra la couronne." }, { w: "prince", c: ART, n: "prince", t: "La paix, jusqu'au bout." }]
    ],
    bete: [
      [{ b: "monde", o: "14% 60%", a: 1.5, z: 2.4, t: "La Vallée. C'est ici que commence la route du grand tournoi." }, { w: "jay", c: BETE, n: "braut", t: "Douze combats nous séparent de la couronne. Je n'en perdrai aucun." }],
      [{ b: "monde", o: "62% 56%", a: 1.5, z: 2.5, t: "Le Royaume. Le château du roi s'y dresse, vide et silencieux." }, { w: "abyss", c: BETE, n: "abyss", t: "Pour entrer, il faut d'abord gagner dans l'Arène." }],
      [{ b: "monde", o: "37% 32%", a: 1.5, z: 2.5, t: "La Forêt. Les plus vieux secrets du pays y sont cachés." }, { w: "jay", c: BETE, n: "jay", t: "Trois cristaux ferment la route du tournoi. Il faut les éteindre." }],
      [{ b: "monde", o: "82% 34%", a: 1.5, z: 2.6, t: "L'Arène. Tout le pays est venu voir qui recevra la couronne." }, { w: "braut", c: BETE, n: "braut", t: "Le plus fort, jusqu'au bout." }]
    ]
  };

  var ENDS = {
    art: [
      { b: "trone", o: "50% 45%", a: 1, z: 1.12, t: "La finale est terminée. Les vainqueurs entrent dans la salle du trône." },
      { b: "trone", o: "58% 82%", op: "67% 74%", a: 1.7, z: 2.4, t: "PRINCE ramasse la couronne. Elle est trop grande pour une seule tête." },
      { w: "prince", c: ART, joy: true, n: "prince", t: "Alors personne ne la portera. Nous déciderons tous ensemble." },
      { b: "monde", o: "50% 50%", a: 1.3, z: 1.05, t: "Depuis ce jour, à Luxeria, on parle avant de se battre. L'Arène reste ouverte, mais seulement pour le jeu." },
      { b: "trone", o: "50% 40%", a: 1.2, z: 1.05, t: "Le roi n'est jamais revenu. Et personne ne sait encore pourquoi." }
    ],
    bete: [
      { b: "trone", o: "50% 45%", a: 1, z: 1.12, t: "La finale est terminée. Les vainqueurs entrent dans la salle du trône." },
      { b: "trone", o: "58% 82%", op: "67% 74%", a: 1.7, z: 2.4, t: "BRAUT ramasse la couronne. Elle est trop grande pour une seule tête." },
      { w: "braut", c: BETE, joy: true, n: "braut", t: "Alors elle restera sur le trône. Celui qui la veut devra me battre." },
      { b: "monde", o: "82% 36%", a: 2.2, z: 1.2, t: "Depuis ce jour, l'Arène est ouverte à tous. Chacun peut y défier le plus fort, dans le respect des règles." },
      { b: "trone", o: "50% 40%", a: 1.2, z: 1.05, t: "Le roi n'est jamais revenu. Et personne ne sait encore pourquoi." }
    ]
  };

  var SECRET = { title: "Il n'y a jamais eu de roi", text: [
    "Il y a longtemps, quatre gardiens ont voulu arrêter les guerres de Luxeria. Personne ne les écoutait. Alors ils ont inventé un roi.",
    "XIXZ, A.D., CAZOU et SCRAB écrivaient ses lettres chacun leur tour. Le pays a cru en lui, et il a vécu en paix.",
    "Puis PRINCE et BRAUT ont voulu le rencontrer. Le mensonge ne pouvait plus durer. Les gardiens ont posé la couronne au sol et ont laissé le trône vide.",
    "Aucun roi n'a jamais tenu Luxeria. Le pays tenait grâce à ceux qui croyaient en lui."
  ] };

  var MAGIC = "Pluie de feu, champions échangés, murs qui bougent : chaque changement est annoncé une manche avant.";

  /* Les douze combats, dans l'ordre de FIGHTS (story.js). */
  var ART_FIGHTS = [
    { before: [
      ["La route du grand tournoi traverse la Vallée. Depuis que le trône est vide, les gardiens bloquent le passage.", "prince:Nous voulons seulement rejoindre le tournoi. Si nous gagnons, les combats s'arrêteront."],
      ["cazou:Tout le monde dit cela. Puis tout le monde se bat pour la couronne.", "koga:Alors mets-nous à l'épreuve.", "cazou:Très bien. Montrez-moi ce que vaut votre paix."]],
      after: ["CAZOU s'écarte et vous ouvre la route.", "cazou:Vous vous êtes battus sans colère. C'est rare. Passez."],
      clue: "La nuit où le roi a disparu, personne ne l'a vu quitter le château." },
    { before: [
      ["BRAUT a appris votre première victoire. Il envoie JAY vous arrêter avant la sortie de la Vallée.", "vini:JAY soigne tous ceux qu'il croise. Pourquoi suit-il BRAUT ?"],
      ["jay:Parce que BRAUT protège les siens. Un pays sans force ne protège personne.", "prince:Un pays toujours en guerre n'a plus personne à protéger.", "jay:Alors le combat décidera."]],
      after: ["JAY s'assoit dans l'herbe, fatigué. Il parle enfin du roi.", "jay:BRAUT a demandé dix fois à le rencontrer. Il n'a jamais eu de réponse."],
      clue: "BRAUT a demandé dix fois à voir le roi. Il ne l'a jamais rencontré." },
    { before: [
      ["Au bout de la Vallée, un vieux château ferme la route du Royaume. Vous y passez la nuit. À l'aube, les gardiens l'encerclent.", "koga:Ils sont quatre, et ils attaquent à deux. Il faut tenir la porte jusqu'à ce qu'ils se fatiguent."],
      ["xixz:Le roi nous a confié cette porte. Rendez-la.", "vini:Même s'il ne revient pas ?", "ad:Surtout s'il ne revient pas."]],
      after: ["La porte tient encore. Les gardiens baissent les armes. A.D. pose à vos pieds une sacoche pleine de lettres royales.", "ad:Je portais ses ordres dans tout le pays. Je ne l'ai jamais vu les écrire."],
      clue: "Les ordres du roi arrivaient par lettres. A.D. les portait, mais ne l'a jamais vu écrire." },

    { before: [
      ["Le Royaume n'ouvre ses portes qu'aux vainqueurs de l'Arène. Quatre équipes se présentent. Une seule entrera.", "koga:BRAUT est là, avec toute son équipe."],
      ["braut:PRINCE. Tu parles de paix, mais tu viens te battre.", "prince:Je me bats pour que ce soit la dernière fois.", "braut:Il n'y a jamais de dernière fois."]],
      after: ["Les portes du Royaume s'ouvrent. BRAUT quitte l'Arène sans un mot.", "{ami}:Regardez la loge du roi, tout en haut. Personne n'y monte jamais."],
      clue: "Dans l'Arène, la loge du roi est couverte de poussière. Personne ne s'y est jamais assis." },
    { before: [
      ["ABYSS n'a pas accepté sa défaite. Il occupe le château du roi et y a réveillé une magie ancienne. Le terrain va changer pendant le combat.", MAGIC],
      ["abyss:Ce château ira à BRAUT. Faites demi-tour.", "vini:Ce château appartient à ceux qui y vivent.", "abyss:Alors venez le prendre."]],
      after: ["La magie s'éteint. Les habitants vous ouvrent la chambre du roi.", "prince:Le lit est fait. Les armoires sont vides."],
      clue: "La chambre du roi est intacte. Personne n'y a jamais dormi." },
    { before: [
      ["Les équipes battues dans l'Arène demandent une revanche. Elles se sont entraînées et connaissent vos coups.", "prince:Nous avons gagné une fois. Nous pouvons encore gagner."],
      ["braut:Tu gagnes des combats, PRINCE. Tu ne gagnes pas le pays.", "prince:Regarde les tribunes. De plus en plus de gens nous suivent.", "braut:Ils suivront le dernier debout."]],
      after: ["La foule vous acclame et lance des pièces sur le sable. Un de vos adversaires hésite à changer de camp.", "koga:C'est étrange. Sur ces pièces, le roi est toujours de dos."],
      clue: "Sur toutes les pièces du pays, le roi est dessiné de dos." },

    { before: [
      ["Vous êtes maintenant cinq. La Forêt cache la route du grand tournoi. Trois cristaux la ferment, et chacun a son pouvoir.", "{ami}:Le premier est un cristal de vie. Il soigne ceux qui restent près de lui."],
      ["scrab:Ce cristal éclaire la Forêt depuis toujours. Il était là avant les rois.", "koga:Nous ne voulons pas le prendre. Nous voulons seulement passer.", "scrab:Pour passer, il faut l'éteindre."]],
      after: ["Le cristal s'éteint. Derrière lui apparaît une très vieille pierre gravée.", "vini:Elle raconte la naissance de Luxeria. Elle ne parle d'aucun roi."],
      clue: "La plus vieille pierre du pays raconte sa naissance. Elle ne parle d'aucun roi." },
    { before: [
      ["Un deuxième cristal brille plus loin. Il crache du feu. BRAUT le défend lui-même, avec des gardiens à ses côtés.", "vini:Il n'a pas l'air en colère. Il a l'air inquiet."],
      ["braut:Tu cherches le roi, toi aussi.", "prince:Qu'est-ce que tu sais ?", "braut:Gagne, et je te le dirai."]],
      after: ["BRAUT tient parole.", "braut:Un an avant sa disparition, je suis entré la nuit dans la salle du trône. Elle était déjà vide."],
      clue: "Un an avant la disparition, BRAUT est entré dans la salle du trône. Elle était déjà vide." },
    { before: [
      ["CAZOU et SCRAB gardent le dernier cristal. Il est dur comme la pierre tant qu'un gardien se tient près de lui.", "BRAUT et les siens sont venus les aider."],
      ["cazou:Arrêtez de chercher le roi. Vous n'aimerez pas la réponse.", "prince:Nous préférons la vérité.", "scrab:Alors venez la mériter."]],
      after: ["Le dernier cristal s'éteint. CAZOU et SCRAB vous laissent passer et demandent à vous suivre.", "scrab:On ne peut pas perdre ce que l'on n'a jamais eu."],
      clue: "SCRAB a dit : « On ne peut pas perdre ce que l'on n'a jamais eu. »" },

    { before: [
      ["Le grand tournoi commence. Tout le pays est venu. L'équipe gagnante dirigera Luxeria.", "{ami}:Il reste trois combats. Après, plus rien ne sera comme avant."],
      ["{garde}:Voici la couronne du roi. Elle ira aux vainqueurs.", "koga:Elle est bien plus grande que je ne le pensais.", "{garde}:Elle a été faite pour être vue de loin."]],
      after: ["Votre équipe est qualifiée. Avant de partir, VINI essaie la couronne.", "vini:Elle est trop grande. Elle n'irait à personne."],
      clue: "La couronne du roi est trop grande. Elle ne va à aucune tête." },
    { before: [
      ["La demi-finale se joue au Royaume, sous les fenêtres du château.", "prince:Encore une victoire, et nous serons en finale."],
      ["{garde}:Même si vous gagnez, le pays aura besoin de croire en quelqu'un.", "vini:Il peut croire en lui-même.", "{garde}:Prouvez-le."]],
      after: ["Vous êtes en finale. Dans les archives du château, PRINCE compare les lettres du roi.", "prince:Ce n'est pas une seule écriture. Il y en a quatre."],
      clue: "Les lettres du roi portent toutes son nom, mais quatre mains différentes les ont écrites." },
    { before: [
      ["Tout se termine là où tout a commencé : dans la Vallée. BRAUT vous attend.", "On raconte que sa force grandit quand il est en danger. Personne ne l'a encore vu de ses yeux."],
      ["braut:Roi ou pas roi, il faut quelqu'un pour tenir ce pays.", "prince:Il faut quelqu'un pour l'écouter.", "braut:Alors battons-nous une dernière fois."]],
      after: ["BRAUT pose un genou au sol, puis se relève. Il tend la main à PRINCE.", "braut:Tu as gagné. Montre-nous ta paix."],
      clue: "Sous le trône, un mot sans signature : « Vous n'avez plus besoin de moi. »" }
  ];

  var BETE_FIGHTS = [
    { before: [
      ["La route du grand tournoi traverse la Vallée. Depuis que le trône est vide, les gardiens bloquent le passage.", "braut:Nous allons au tournoi. Un pays sans chef tombe au premier danger."],
      ["ad:Tu veux la couronne pour toi, BRAUT.", "braut:Je la veux pour celui qui saura la défendre. Que le plus fort gagne.", "ad:Alors commence par nous."]],
      after: ["A.D. s'écarte et vous laisse passer.", "jay:Le roi a disparu, et ils ne le cherchent même pas."],
      clue: "Les gardiens n'ont jamais cherché le roi. Ils ne semblent pas inquiets." },
    { before: [
      ["PRINCE a appris votre première victoire. Il envoie KOGA vous arrêter avant la sortie de la Vallée.", "abyss:KOGA est rapide. Ne le quittez pas des yeux."],
      ["koga:Si BRAUT gagne, le pays ne connaîtra plus que la guerre.", "braut:Si PRINCE gagne, le pays oubliera comment se défendre.", "koga:Alors je dois vous arrêter ici."]],
      after: ["KOGA reprend son souffle et regarde vers le château.", "koga:PRINCE a joué dix fois sous la fenêtre du roi. Elle ne s'est jamais ouverte."],
      clue: "PRINCE a joué dix fois sous la fenêtre du roi. Elle ne s'est jamais ouverte." },
    { before: [
      ["Au bout de la Vallée, un vieux château ferme la route du Royaume. Vous y passez la nuit. À l'aube, les gardiens l'encerclent.", "abyss:Ils sont quatre, et ils attaquent à deux. Il faut tenir la porte jusqu'à ce qu'ils se fatiguent."],
      ["cazou:Le roi nous a confié cette porte. Rendez-la.", "jay:Même s'il ne revient pas ?", "scrab:Surtout s'il ne revient pas."]],
      after: ["La porte tient encore. Les gardiens baissent les armes. CAZOU vous invite à manger près du feu.", "cazou:Je préparais les repas du roi. Les assiettes revenaient toujours pleines."],
      clue: "CAZOU préparait les repas du roi. Les assiettes revenaient toujours pleines." },

    { before: [
      ["Le Royaume n'ouvre ses portes qu'aux vainqueurs de l'Arène. Quatre équipes se présentent. Une seule entrera.", "jay:PRINCE est là, avec toute son équipe."],
      ["prince:BRAUT. Tu veux la guerre pour obtenir une couronne.", "braut:Je veux un pays qui n'a peur de personne.", "prince:Il aura peur de toi."]],
      after: ["Les portes du Royaume s'ouvrent. PRINCE quitte l'Arène sans un mot.", "{ami}:Regardez la statue du roi. Elle n'a pas de visage."],
      clue: "Dans l'Arène, la statue du roi n'a pas de visage. Le sculpteur n'a jamais su à quoi il ressemblait." },
    { before: [
      ["VINI n'a pas accepté sa défaite. Elle est entrée en secret au château du roi et y a réveillé une magie ancienne. Le terrain va changer pendant le combat.", MAGIC],
      ["vini:Ce château n'a pas besoin de soldats.", "abyss:Il a besoin de murs solides, et de gens pour les tenir.", "vini:Alors passez d'abord devant moi."]],
      after: ["La magie s'éteint. VINI vous laisse entrer au château et s'arrête devant le manteau du roi.", "vini:C'est moi qui l'ai cousu. Personne n'a voulu me donner ses mesures."],
      clue: "VINI a cousu le manteau du roi. Personne n'a jamais voulu lui donner ses mesures." },
    { before: [
      ["Les équipes battues dans l'Arène demandent une revanche. Elles se sont entraînées et connaissent vos coups.", "braut:Elles reviennent plus fortes. C'est à cela que sert un combat."],
      ["prince:Tu gagnes des combats, BRAUT. Tu ne gagnes pas le pays.", "braut:Regarde les tribunes. Elles se lèvent pour nous.", "prince:Elles se lèvent parce qu'elles ont peur."]],
      after: ["La foule vous acclame. Les anciens du Royaume racontent le roi. Un de vos adversaires hésite à changer de camp.", "abyss:L'un le dit grand, l'autre petit. Aucun ne décrit la même personne."],
      clue: "Les anciens racontent tous le roi, mais aucun ne décrit la même personne." },

    { before: [
      ["Vous êtes maintenant cinq. La Forêt cache la route du grand tournoi. Trois cristaux la ferment, et chacun a son pouvoir.", "{ami}:Le premier est un cristal de vie. Il soigne ceux qui restent près de lui."],
      ["ad:Ce cristal éclaire la Forêt depuis toujours. Il était là avant les rois.", "braut:Garde ton cristal. Nous voulons seulement la route.", "ad:Pour passer, il faut l'éteindre."]],
      after: ["Le cristal s'éteint. Dans une clairière, vous trouvez la table où se réunissent les gardiens.", "jay:Quatre chaises. Aucune pour le roi."],
      clue: "Les gardiens se réunissent en secret dans la Forêt. À leur table, il n'y a pas de place pour le roi." },
    { before: [
      ["Un deuxième cristal brille plus loin. Il crache du feu. VINI le défend elle-même, avec des gardiens à ses côtés.", "jay:Elle n'a pas l'air en colère. Elle a l'air inquiète."],
      ["vini:Vous cherchez le roi, vous aussi.", "braut:Qu'est-ce que tu sais ?", "vini:Gagnez, et je vous le dirai."]],
      after: ["VINI tient parole.", "vini:J'ai cherché ses traces autour du château. Il n'y en a aucune."],
      clue: "VINI a cherché les traces du roi autour du château. Il n'y en a aucune." },
    { before: [
      ["XIXZ et A.D. gardent le dernier cristal. Il est dur comme la pierre tant qu'un gardien se tient près de lui.", "{chef} et les siens sont venus les aider."],
      ["xixz:Arrêtez de chercher le roi. Vous n'aimerez pas la réponse.", "braut:Je n'ai pas peur des réponses.", "ad:Alors venez la mériter."]],
      after: ["Le dernier cristal s'éteint. XIXZ et A.D. vous laissent passer et demandent à vous suivre.", "ad:Le roi était là tant que tout le monde y croyait."],
      clue: "A.D. a dit : « Le roi était là tant que tout le monde y croyait. »" },

    { before: [
      ["Le grand tournoi commence. Tout le pays est venu. L'équipe gagnante dirigera Luxeria.", "{ami}:Il reste trois combats. Après, plus rien ne sera comme avant."],
      ["{garde}:Voici la couronne du roi. Elle ira aux vainqueurs.", "jay:Elle est bien plus grande que je ne le pensais.", "{garde}:Elle a été faite pour être vue de loin."]],
      after: ["Votre équipe est qualifiée. JAY ramasse un objet tombé de la poche d'un gardien.", "jay:C'est le sceau du roi. Celui qui ferme ses lettres."],
      clue: "Le sceau du roi, qui ferme ses lettres, était dans la poche d'un gardien." },
    { before: [
      ["La demi-finale se joue au Royaume, sous les fenêtres du château.", "braut:Encore une victoire, et nous serons en finale."],
      ["{garde}:Même si vous gagnez, la force ne suffira pas à tenir ce pays.", "abyss:Elle suffit à le garder debout.", "{garde}:Prouvez-le."]],
      after: ["Vous êtes en finale. Dans les archives du château, ABYSS ouvre le livre des comptes.", "abyss:Toutes les dépenses du château sont là. Aucune n'est pour le roi."],
      clue: "Le livre des comptes note toutes les dépenses du château. Aucune n'est pour le roi." },
    { before: [
      ["Tout se termine là où tout a commencé : dans la Vallée. {chef} vous attend.", "On raconte que sa force grandit en cas de danger. Personne ne l'a encore vu de ses yeux."],
      ["{chef}:Roi ou pas roi, personne ne doit régner par la peur.", "braut:Personne ne doit régner sans force.", "{chef}:Alors battons-nous une dernière fois."]],
      after: ["{chef} pose un genou au sol, puis se relève et tend la main à BRAUT.", "{chef}:Vous avez gagné. Protégez ce pays."],
      clue: "Sous le trône, un mot sans signature : « Le pays est à vous. »" }
  ];

  /* ---------- pendant le combat ----------
     start : la réplique d'un adversaire, combat par combat (il doit être en jeu dès le début).
     Les autres se disent par champion. {mort} : l'allié qui vient de tomber. */
  var TALK = {
    start: {
      art: ["cazou:La route est fermée.", "jay:BRAUT compte sur moi. Je ne reculerai pas.", "xixz:Rendez la porte, et personne ne sera blessé.",
        "braut:Une seule équipe entrera au Royaume. La mienne.", "abyss:Même les murs du château sont avec moi.", "braut:Cette fois, je connais tes coups.",
        "{xixz}:Le cristal nous soigne. Et vous, qui vous soigne ?", "braut:Attention où tu marches, PRINCE. Ce cristal brûle.", "scrab:Tant que je reste ici, le cristal ne craint rien.",
        "braut:Tout le pays nous regarde.", "{xixz}:Montrez-nous que le pays peut vous suivre.", "braut:C'est la dernière. Donne tout ce que tu as."],
      bete: ["cazou:La route est fermée.", "koga:PRINCE compte sur moi. Je ne reculerai pas.", "cazou:Rendez la porte, et personne ne sera blessé.",
        "prince:Une seule équipe entrera au Royaume. La mienne.", "vini:Même les murs du château sont avec moi.", "prince:Cette fois, je connais tes coups.",
        "{xixz}:Le cristal nous soigne. Et vous, qui vous soigne ?", "vini:Attention où tu marches, BRAUT. Ce cristal brûle.", "xixz:Tant que je reste ici, le cristal ne craint rien.",
        "vini:Tout le pays nous regarde.", "{xixz}:Montrez-nous que le pays peut vous suivre.", "{chef}:C'est la dernière. Donne tout ce que tu as."]
    },
    reply: {
      prince: "Je ne me bats pas contre toi. Je me bats pour la paix.", koga: "Alors ne perdons pas de temps.", vini: "Tout ce que tu lances, je te le renvoie.", braut: "Assez parlé.", abyss: "Avance, je t'attends.",
      jay: "Je veille sur mon équipe.", xixz: "Restez près de moi, et vous tiendrez.", ad: "Je soigne les miens. Méfie-toi des autres.", cazou: "Tu ne sais pas encore où tu vas tomber.", scrab: "Il va faire froid."
    },
    fall: {
      prince: "{mort} ! Je continue pour toi.", koga: "{mort} est à terre. Je vais répondre.", vini: "Vous paierez pour {mort}.", braut: "{mort} ! Relève-toi vite, je m'occupe d'eux.", abyss: "{mort} est tombé au combat. La ligne tient encore.",
      jay: "{mort} ! Je n'ai pas pu te soigner à temps.", xixz: "J'aurais dû protéger {mort}.", ad: "{mort} s'en remettra. Continuons.", cazou: "Ils ont eu {mort}. Changeons de plan.", scrab: "Pour {mort}, je vais tout geler."
    },
    low: {
      prince: "Je tiens encore debout. La musique n'est pas finie.", koga: "Un seul coup me suffit pour revenir.", vini: "Approche. Tu verras ton propre coup.", braut: "C'est tout ce que tu as ?", abyss: "La pierre se fend. Elle ne casse pas.",
      jay: "Je soigne tout le monde, sauf moi.", xixz: "Je suis le dernier mur. Je tiendrai.", ad: "Je connais mes blessures. Celle-ci ne suffira pas.", cazou: "Tu crois avoir gagné ? Regarde bien ta place.", scrab: "Même la glace qui fond peut couper."
    },
    awake: { braut: "Je ne tomberai pas devant tout le pays. Voici ma vraie force !", prince: "Je ne peux pas perdre maintenant. Écoutez ma dernière chanson !", vini: "Assez ! Vous allez voir ce que cache le miroir !" }
  };

  /* ---------- l'enquête ---------- */

  var THEORIES = [
    { id: "parti", text: "Le roi est parti vivre loin de Luxeria.", why: "Il aurait laissé des traces. VINI n'en a trouvé aucune." },
    { id: "cache", text: "Les gardiens cachent le roi.", why: "Les gardiens cachaient bien quelque chose, mais pas le roi." },
    { id: "avant", text: "Le roi est mort depuis longtemps.", why: "Alors quelqu'un l'aurait connu. Personne ne sait le décrire." },
    { id: "jamais", text: "Personne n'a jamais été roi.", why: "Très peu de gens l'avaient compris avant cette page.", ok: true }
  ];

  /* ---------- les recrues ----------
     why : pourquoi ce champion rejoint l'équipe ; friend : ce qu'en pense un ancien allié. */
  var JOINS = {
    art: {
      xixz: { why: ["J'ai gardé une porte toute ma vie. Je veux voir ce qu'il y a derrière."], friend: "{garde}:Qui protégera la Vallée, maintenant ? Reviens-nous vite, XIXZ." },
      ad: { why: ["J'ai porté cent lettres du roi. Je veux savoir qui les écrivait."], friend: "{garde}:A.D. pose trop de questions. Il a peut-être raison." },
      abyss: { why: ["J'ai occupé un château pour BRAUT. J'y ai vu des gens qui avaient peur de moi.", "Je ne veux plus de ce regard."], friend: "braut:Tu étais mon bouclier, ABYSS. Je ne te ferai aucun cadeau." },
      jay: { why: ["BRAUT protège les siens. Vous, vous protégez tout le monde.", "Un soigneur devrait être avec vous."], friend: "braut:Pars si tu veux, JAY. Mais qui soignera mes blessures ?" },
      cazou: { why: ["Je vous ai dit de ne pas chercher le roi. Vous avez continué.", "Je préfère être avec vous quand vous trouverez."], friend: "{garde}:Tu avais promis de te taire, CAZOU." },
      scrab: { why: ["Le dernier cristal est éteint. Je n'ai plus rien à garder.", "Je veux voir la fin de cette histoire."], friend: "{garde}:La Forêt sera bien calme sans SCRAB." }
    },
    bete: {
      cazou: { why: ["J'ai préparé des repas que personne ne mangeait. Avec vous, au moins, les assiettes sont vides."], friend: "{garde}:CAZOU parle toujours trop. Surveillez-le." },
      scrab: { why: ["Vous avez tenu la porte toute une journée. Personne n'avait réussi avant vous.", "Je veux me battre avec les plus forts."], friend: "{garde}:SCRAB a choisi la force. Nous verrons si elle suffit." },
      prince: { why: ["J'ai chanté la paix pendant des années, et rien n'a changé.", "Si vous devez gagner, je veux être là pour que la victoire serve à tous."], friend: "vini:Tu nous abandonnes, PRINCE ? Alors je porterai la paix sans toi." },
      koga: { why: ["J'ai couru pour PRINCE sans jamais choisir ma route.", "Aujourd'hui, je choisis."], friend: "vini:Je croyais te connaître, KOGA. Nous nous reverrons en finale." },
      xixz: { why: ["Le roi était un mur pour ce pays. Ce mur est tombé.", "Il en faut un autre, et vous êtes solides."], friend: "{garde}:Même XIXZ s'en va. Nous étions quatre." },
      ad: { why: ["Je vous ai dit que le roi était là tant que tout le monde y croyait.", "Maintenant, je veux croire en quelqu'un de vrai."], friend: "{garde}:A.D. en a déjà trop dit." }
    }
  };

  return { TALK: TALK, THEORIES: THEORIES, JOINS: JOINS, INTRO: INTRO, CHAPTERS: CHAPTERS, ENDS: ENDS, SECRET: SECRET, FIGHTS: { art: ART_FIGHTS, bete: BETE_FIGHTS } };
})();
