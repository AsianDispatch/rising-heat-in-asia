<script>
  import { asset } from './svg.js';
  import { reveal } from './reveal.js';
</script>

<!-- Strips on both sides: the Dhaka dateline above, the linking note below. -->
<section class="prose prose--clear-top prose--clear-bottom">
  <div class="prose__inner">
    <p class="prose__block" use:reveal>
      A 23-year-old student from Dhaka, Bangladesh, Fariha Tasnim, studies at the University of Asia
      Pacific (UAP).
    </p>

    <figure class="prose__block" use:reveal>
      <img
        src={asset('fariha.webp')}
        alt="Fariha Tasnim, a 23-year-old student at the University of Asia Pacific in Dhaka, Bangladesh."
        loading="lazy"
        width="1080"
        height="1055"
      />
      <figcaption>
        Fariha Tasnim, a 23-year-old student studying at University of Asia Pacific (UAP) in Dhaka in
        Bangladesh.
      </figcaption>
    </figure>

    <p class="prose__block blurb" use:reveal>
      She says, “I have developed <b>rashes</b> on my body, I am
      <b>unable to sleep at night because of the heat.</b> My body feels <b>dehydrated</b>, and in
      some cases, when the heat becomes extremely intense, <b>blister-like spots appear.</b>”
    </p>

    <p class="prose__block" use:reveal>
      Tasnim spends nearly six hours on an average in the heat every day. She travels to her
      university to attend classes and then to the homes of the students she teaches. She mentions
      that going outside in the heat is unavoidable because of college and work.
    </p>
  </div>
</section>

<style>
  .blurb {
    margin-top: 8px;
  }
</style>
